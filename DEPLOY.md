# Patty King on AWS

This optional AWS SAM project serves the guest site, the staff dashboard and the API at one HTTPS origin. The local site works independently. Deploying creates billable AWS resources and a public site. No local reservations or passwords are included in the package.

## Prepare

Use a region with at least two availability zones, PostgreSQL 18 for RDS on db.t4g.micro and sufficient Lambda concurrency for the selected reservation. The default reserves ten simultaneous web invocations. Check account quotas and costs first. The template enables Multi-AZ and deletion protection by default. A sandbox can use `MultiAZ=false` to omit the standby.

From the source, use Node.js 22 or later and npm.

```sh
npm ci
npm run package
```

The build puts a bundled Node handler and the Next.js export under `.lambda/`. If using the prebuilt AWS archive, extract it and use its top-level folder directly. Keep the hidden `.lambda/` directory alongside `template.yaml`. Both functions reference this directory.

## Deploy and initialize

When ready to publish, use the [AWS SAM CLI](https://docs.aws.amazon.com/serverless-application-model/latest/developerguide/using-sam-cli-deploy.html) with the intended AWS profile and region. The template creates IAM roles.

```sh
sam validate --lint --template-file template.yaml
sam deploy --guided --template-file template.yaml --capabilities CAPABILITY_IAM
```

1. Review the change set, the destination account and region, the public HTTP endpoint and recurring charges before confirming.
2. In the stack outputs, find `MigrationFunctionName`. Open that function in the Lambda console and run **Test** with an empty JSON object `{}`. Expect `{"ok":true}`. Run it again after redeployment or an application database password change. This operator-only function uses the RDS-managed secret to create the schema and provision the restricted PostgreSQL role. It has no web route.
3. Open `SiteUrl`. Retrieve the generated staff password privately from Secrets Manager using `StaffSecretArn`. Sign in at `/admin` on the same origin.
4. Submit a test booking and verify it on its service date in both staff tabs. Cancel the test booking and check that its table becomes available before sharing the site.

## Operations

API Gateway routes the site and API to one Lambda. The web function has access to the application and staff secrets. Each execution environment uses at most one active PostgreSQL connection. The database is private, traffic to PostgreSQL uses TLS, and the private Secrets Manager endpoint spans two subnets. Static assets share the web function's concurrency. This arrangement targets a small portfolio site. Reassess caching, concurrency and database pooling before a high-traffic launch.

RDS is encrypted with a customer-managed key and retains automated backups for seven days. The template retains function and PostgreSQL logs for 14 days. Check RDS, storage, Secrets Manager, the interface endpoint, KMS, logs, API Gateway, traffic and Lambda usage when budgeting.

To retire the stack, back up any required records. Set `DeletionProtection=false` in a stack update first. Deleting the stack requests a final database snapshot and retains the encryption key. Inspect retained snapshots, keys and deployment artifacts separately for continuing charges. Preserve the key for as long as the encrypted backups are needed.
