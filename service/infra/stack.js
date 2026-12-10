// S3 bucket (private) + CloudFront (read-only, CORS for the site) + hourly Lambda that writes CDEC files.
// No live proxy: visitors only ever read static files, so nothing can be steered to another site.
import { Duration, RemovalPolicy, Stack, CfnOutput } from 'aws-cdk-lib'
import * as s3 from 'aws-cdk-lib/aws-s3'
import * as cloudfront from 'aws-cdk-lib/aws-cloudfront'
import * as origins from 'aws-cdk-lib/aws-cloudfront-origins'
import * as lambda from 'aws-cdk-lib/aws-lambda'
import { NodejsFunction, OutputFormat } from 'aws-cdk-lib/aws-lambda-nodejs'
import * as logs from 'aws-cdk-lib/aws-logs'
import * as events from 'aws-cdk-lib/aws-events'
import * as targets from 'aws-cdk-lib/aws-events-targets'
import { fileURLToPath } from 'node:url'
import { dirname, join } from 'node:path'

const here = dirname(fileURLToPath(import.meta.url))
const repo = join(here, '..', '..')

// Sites allowed to read the files from a browser.
export const ALLOWED_ORIGINS = [
  'https://rivers.danefrazier.com',
  'https://main.d5guxeme731au.amplifyapp.com',
  'http://localhost:5173',
]

export class RiversDataStack extends Stack {
  constructor(scope, id, props) {
    super(scope, id, props)

    const bucket = new s3.Bucket(this, 'Data', {
      blockPublicAccess: s3.BlockPublicAccess.BLOCK_ALL,
      encryption: s3.BucketEncryption.S3_MANAGED,
      enforceSSL: true,
      // Only a copy of public CDEC data: safe to delete with the stack.
      removalPolicy: RemovalPolicy.DESTROY,
      autoDeleteObjects: true,
    })

    const cors = new cloudfront.ResponseHeadersPolicy(this, 'Cors', {
      corsBehavior: {
        accessControlAllowOrigins: ALLOWED_ORIGINS,
        accessControlAllowMethods: ['GET', 'HEAD', 'OPTIONS'],
        accessControlAllowHeaders: ['*'],
        accessControlAllowCredentials: false,
        accessControlMaxAge: Duration.hours(1),
        originOverride: true,
      },
      securityHeadersBehavior: {
        contentTypeOptions: { override: true },
        strictTransportSecurity: { accessControlMaxAge: Duration.days(365), includeSubdomains: false, override: true },
        referrerPolicy: { referrerPolicy: cloudfront.HeadersReferrerPolicy.NO_REFERRER, override: true },
      },
    })

    const cache = new cloudfront.CachePolicy(this, 'Cache', {
      defaultTtl: Duration.minutes(10),
      minTtl: Duration.seconds(0),
      maxTtl: Duration.minutes(30),
      enableAcceptEncodingGzip: true,
      enableAcceptEncodingBrotli: true,
      // Vary on Origin so a CORS answer for one site is never served to another.
      headerBehavior: cloudfront.CacheHeaderBehavior.allowList('Origin'),
    })

    const cdn = new cloudfront.Distribution(this, 'Cdn', {
      defaultBehavior: {
        origin: origins.S3BucketOrigin.withOriginAccessControl(bucket),
        viewerProtocolPolicy: cloudfront.ViewerProtocolPolicy.REDIRECT_TO_HTTPS,
        allowedMethods: cloudfront.AllowedMethods.ALLOW_GET_HEAD_OPTIONS,
        cachePolicy: cache,
        responseHeadersPolicy: cors,
        compress: true,
      },
      priceClass: cloudfront.PriceClass.PRICE_CLASS_100,
      comment: 'rivers data service (CDEC copy)',
    })

    const job = new NodejsFunction(this, 'Job', {
      entry: join(repo, 'service', 'job', 'handler.js'),
      handler: 'handler',
      runtime: lambda.Runtime.NODEJS_22_X,
      architecture: lambda.Architecture.ARM_64,
      memorySize: 512,
      timeout: Duration.minutes(5),
      environment: { BUCKET: bucket.bucketName },
      projectRoot: join(repo, 'service'),
      depsLockFilePath: join(repo, 'service', 'package-lock.json'),
      bundling: { format: OutputFormat.ESM, target: 'node22', externalModules: ['@aws-sdk/*'], minify: true },
      logGroup: new logs.LogGroup(this, 'JobLogs', { retention: logs.RetentionDays.TWO_WEEKS, removalPolicy: RemovalPolicy.DESTROY }),
      description: 'Hourly: copy CDEC readings used by rivers.danefrazier.com to S3',
    })
    // Read (with list, so a missing file reads as "not found") and write; no delete.
    bucket.grantRead(job)
    bucket.grantPut(job)

    new events.Rule(this, 'Hourly', {
      schedule: events.Schedule.rate(Duration.hours(1)),
      targets: [new targets.LambdaFunction(job, { retryAttempts: 1 })],
    })

    new CfnOutput(this, 'DataServiceUrl', { value: `https://${cdn.distributionDomainName}`, description: 'Set as VITE_DATA_SERVICE for the site build' })
    new CfnOutput(this, 'JobName', { value: job.functionName })
  }
}
