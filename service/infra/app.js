// CDK app for the rivers data service. Deploy from service/: `npx cdk diff`, then `npx cdk deploy`.
import { App, Tags } from 'aws-cdk-lib'
import { RiversDataStack } from './stack.js'

const app = new App()
const stack = new RiversDataStack(app, 'RiversData', {
  // Same region as the Amplify app. Account comes from the deploying credentials.
  env: { region: 'us-west-2', account: process.env.CDK_DEFAULT_ACCOUNT },
  description: 'rivers: hourly CDEC copy to S3 behind CloudFront for rivers.danefrazier.com',
})
Tags.of(stack).add('Project', 'rivers')
