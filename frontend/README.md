# StockFlow website

The Next.js website for StockFlow. It contains the customer shop, the customer account and the management portal. All data comes from the [backend](../backend/README.md).

## Start it

You need Node.js 24 and a running backend. The [main README](../README.md#run-it-on-your-computer) explains the full setup.

```bash
npm ci
npm run dev
```

Open http://localhost:3000.

| Command | Use |
| --- | --- |
| `npm run dev` | Start the development server |
| `npm run lint` | Check the code style |
| `npm run build` | Build for production, with a type check |
| `npm run start` | Serve the production build |

## Settings

Put these in `frontend/.env.local`. All are optional on your own computer. Build again after changing one.

| Name | Use |
| --- | --- |
| `API_URL` | Backend address, without a slash at the end. Default: `http://localhost:5000` |
| `NEXT_PUBLIC_SITE_URL` | Public address of the website, used in links for search engines |
| `NEXT_PUBLIC_DEMO_CUSTOMER_EMAIL`, `NEXT_PUBLIC_DEMO_CUSTOMER_PASSWORD` | Show the demo button on the customer login page |
| `NEXT_PUBLIC_DEMO_ADMIN_EMAIL`, `NEXT_PUBLIC_DEMO_ADMIN_PASSWORD` | Show the demo button on the portal login page |

Everyone can read `NEXT_PUBLIC_` values in the browser, so use throwaway demo accounts only.

## Pages

| Area | Addresses |
| --- | --- |
| Shop | `/`, `/shop`, `/product/[slug]`, `/cart`, `/checkout`, `/track-order` |
| Information | `/about`, `/contact`, `/help`, `/shipping`, `/returns`, `/payment-methods`, `/privacy`, `/terms`, `/cookies` |
| Customer sign-in | `/login`, `/register`, `/forgot-password` |
| Customer account | `/dashboard/user`, with `orders`, `wishlist`, `cards`, `addresses`, `notifications` and `profile` |
| Portal, every role | `/portal`, with `inventory`, `orders`, `pos`, `transfers`, `procurement`, `returns`, `drafts` and `notifications` |
| Portal, Admin and Manager | `reports`, `storefront`, `delivery`, `team` and `audit` |
| Portal, Admin only | `admin/branches`, `admin/team`, `admin/admins`, `admin/catalog` and `admin/settings` |

Managers and Staff need an active branch assignment before they can work. The old `/dashboard/admin` addresses go to `/portal`.

## Folders

```text
src/
  app/          Pages and layouts: (storefront), (portal) and (portal-auth)
  api/          One file per feature with its backend calls
  hook/         One file per feature with its TanStack Query hooks
  schemas/      Zod rules for the forms
  types/        Types of the API responses
  components/
    ui/         Basic parts such as dialogs, selects and the theme switch
    shared/     Parts used by both the shop and the portal
    forms/      TanStack Form forms
    layout/     Shop header, menus and footer
    storefront/ account/ cart/ checkout/ portal/   Parts of one area
  providers/    Query client, bag and store branding
  libs/         API client, query keys, live updates and site texts
  utils/        Small helper functions
  proxy.ts      Sends signed-out visitors to the right login page
public/         Logo and demo product pictures
```

## How data flows

```text
page or component -> hook/<feature>.hook.ts -> api/<feature>.api.ts -> libs/api.ts -> /api/v1
```

- Components never call `fetch`. They use a hook.
- Query keys are in `libs/query-keys.ts`. A change refreshes every list that shows the same data.
- Every list shows a loading, empty and error state. An error has a **Try again** button.
- Forms check input with Zod before sending it and show mistakes beside the field.
- Actions that cannot be undone ask first.

### Lists with pages

`usePaging` and `useExistingPage` in `hook/paging.hook.ts` hold the page number. They go back to page 1 when a filter changes, and to the last page that exists when a list gets shorter. The shop and account use `components/shared/PageButtons.tsx`. The portal uses `Pager` and `DataTable` from `components/portal/ui.tsx`.

Use the `page` and `limit` of the API where it has them. Lists the API returns whole, such as branches, team, categories, addresses and the wishlist, are split into pages in the browser.

### Live updates

The browser opens a Socket.IO connection to `/socket.io` on the website address, and the website passes it to `API_URL`. Two events arrive: `notification.created` updates the bell and the notification list, and `order.updated` updates the customer's orders.

The bell in the portal and in the customer account opens the latest six notifications, with a **See All** button to the full page.

### Sign-in

The backend keeps the session in cookies that scripts cannot read. `libs/api.ts` renews an expired session once and repeats the request. `proxy.ts` checks the session before an account or portal page opens, and login returns the visitor to the page they wanted.

## Problems and fixes

| Problem | What to check |
| --- | --- |
| Pages show a connection error | Is the backend running, and does `API_URL` point to it? |
| Google or online payment is missing | The backend has no keys for it |
| A Manager or Staff member sees no branch | An Admin must assign them to an active branch |
| Live updates do not arrive | The backend must run as a server that stays on, as on Render. Serverless hosting cannot hold the connection |
