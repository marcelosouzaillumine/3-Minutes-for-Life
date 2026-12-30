// Infrastructure as Code for the Railway service of the 3 Minutes for Life web app.
// Railway does not read this file during deploys: it only takes effect through `railway config plan` / `apply`.
// https://docs.railway.com/infrastructure-as-code
import { defineRailway, github, preserve, project, service } from 'railway/iac';

// The ILLUMINE OS project holds services of several repositories. A named partial only ever deletes what it owns, so this
// file cannot remove the others. Do not remove or rename this line.
export const partial = '3minutes-web';

export default defineRailway(() => {
  const web = service('3minutes-web', {
    source: github('marcelosouzaillumine/3-Minutes-for-Life', { branch: 'main', checkSuites: false }),
    build: { builder: 'DOCKERFILE', dockerfilePath: 'Dockerfile' },
    deploy: { restartPolicyType: 'ON_FAILURE', restartPolicyMaxRetries: 5, healthcheckPath: '/' },
    replicas: { 'us-east4-eqdc4a': 1 },
    // A variable that exists in Railway and is missing here is DELETED by apply.
    env: {
      PORT: '8080',
      VITE_ILLUMINE_URL: 'https://splendid-nourishment-production-8e84.up.railway.app',
      VITE_TENANT_SLUG: '3minutes',
      // Public OAuth client id (it ships inside the app bundle).
      VITE_GOOGLE_CLIENT_ID: '713202203948-hr4a5i6p5ialo5fqc9g6r0nqlbongd3i.apps.googleusercontent.com',
      VITE_SENTRY_DSN: preserve()
    }
  });

  return project('ILLUMINE OS', { resources: [web] });
});
