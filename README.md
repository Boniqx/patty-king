# Patty King

A fictional West Texas burger joint built with React, Next.js, TypeScript and GSAP. The guest experience and the staff dashboard share a reservation database. The project runs locally without an AWS account.

## Open the site on a Mac

Open `Start-Patty-King.command` in the project folder. It opens the existing site if it is already running. Otherwise it starts a server on this computer. Keep that Terminal window open during use. Press Control-C to stop it. On the first run of a fresh copy, the launcher installs dependencies and builds the site. It requires Node.js 22 or newer and npm.

- [Guest site](http://127.0.0.1:3177/) — start at the roadside or use Menu.
- [Service board](http://127.0.0.1:3177/admin) — sign in with the password in `.patty-king/staff-password.txt`. Press Command-Shift-period in Finder to show hidden files. Use the same project folder each time to keep the same password and reservations.

For manual setup, run these commands in the project folder.

```sh
npm ci
npm run build
npm start
```

For development, stop the server and run `npm run dev` on the same port. To refresh the compiled site after editing, run `npm run build` before starting it again. Both modes use `server/local.ts`. A stand-alone HTML file has no connection to the reservation service.

## Try a service

1. Scroll or use the arrow keys to approach the restaurant. Select a burger to explore the layers. Select a soda to change flavors. The Patty King logo returns home from either view. Closing an item returns to the current scene.
2. Choose **Reserve a table** beside the navigation on any of the eight steps of a burger story, or below the soda flavors. The selected item starts your editable preorder. Closing the form returns to the same step. Choose a party size, date, time and available table. Reservations from the main navigation or last scene start with an empty order.
3. Enter a name and phone number. Change quantities, add drinks or clear the preorder. Review the visit, confirm and save the displayed code. The database commits the reservation before the receipt appears. There is no email, SMS or online payment. Preorders are paid at the restaurant.
4. On the service board, choose the same service date. Search by name, table or code. Staff can seat or cancel a confirmed party. Kitchen orders progress from received to preparing, ready and served. Finishing a seated party also marks any remaining order served. Completion and cancellation release the table. The board refreshes every 30 seconds and has a manual refresh control.

The layout is a sample restaurant with three window booths, three center tables and three wall booths. Groups of one to eight can reserve up to 60 days ahead. Start times run from 11 a.m. through 9 p.m. Central, every half hour. Each seating lasts 90 minutes. Choosing a table in the form does not hold it. If someone books it first, the guest can choose another without losing their details or order.

## Local data and access

The embedded PostgreSQL engine, PGlite, stores data under `.patty-king/postgres`. A random shared staff password is generated on first launch. Passwords and guest records are private. Keep the whole `.patty-king` folder out of shared copies, public hosting and version control. Stop the server before backing up that folder. Set `PK_DATA_DIR` to use a separate private directory when running manually. Only one server should use a given directory at a time.

Staff sessions last eight hours or until sign-out. A shared password is intended for this portfolio version. Before operating a real venue, review staff access, guest privacy and retention, service hours, menu claims and the physical table layout. Bookings stay on disk until removed by the operator. A later AWS deployment starts with an independent database.

## Code and checks

- `app/page.tsx`, `app/walk.ts`, `app/style.css` control the street and dining room. Preserve photo framing when changing the entrance.
- `app/menu.ts`, `app/ingredients.tsx` and `app/details.css` control the eight-stop stories, soda flavors and cooking loops. The films use animated food photographs. Keep the [photo credits](public/credits.txt) with the project.
- `app/booking.ts` defines table capacity, time slots, menu prices and shared types. `app/reservation.tsx` and `app/admin/` contain the guest and staff interfaces.
- `server/api.ts`, `server/reservations.ts` and `server/database.ts` handle authentication, pricing, validation and transactions. Each reservation claims three consecutive half-hour slots with a unique key on date, time slot and table. Retrying the same request returns its original record.
- `server/lambda.ts` adapts the same service for API Gateway and RDS PostgreSQL. [AWS deployment notes](DEPLOY.md) cover packaging, initialization and cleanup.

```sh
npm run typecheck
npm run test:api
npx playwright install chromium firefox webkit
npm test
```

The API tests run with the restricted database role. The browser suite uses a separate temporary database and port 3188. It checks scrolling, orientation, the menu, booking conflicts, staff access and kitchen tickets. For a locally installed Google Chrome, use `USE_CHROME=1 npm test` with Firefox and WebKit installed through Playwright.
