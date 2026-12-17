# AskTrip static site

This folder contains a production static build of the existing React application and the standalone admin page. The React source remains in the original project.

## Deploy

Publish this folder as the static web root. Configure the host to:

- Serve `index.html` for the application routes (for example, `/hotels` and `/profile`) so client-side routing works on refresh.
- Proxy `/api/*` to the AskTrip Express API, or otherwise make those endpoints available at the same origin. The application uses the API for authentication, live data, and account actions.
- Allow the static site's origin in the API's `CLIENT_ORIGIN` setting when using a separate API origin.

The admin page is at `/admin/`. It asks for the API base URL and admin token when signing in.

To regenerate this output, run the Vite production build from the original project and set its output directory to this folder.
