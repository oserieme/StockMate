# StockMate

Multi-business inventory and sales management web application for provision stores, mini-marts, and retail shops. Built with React, TypeScript, Tailwind CSS, Firebase Authentication, and Cloud Firestore.

## Features
- **Authentication**: Google Sign-In and Email/Password registration & login with email verification enforcement.
- **Multi-Business Profiles**: Register and switch between multiple retail businesses, each strictly isolated under its authenticated owner.
- **Dashboard**: Total sales today, total products, estimated revenue, 7-day sales chart, low-stock alerts, and recent receipts.
- **Product Management**: Add, edit, delete, search, and filter products with buying/selling prices in Nigerian Naira (`₦`), units, stock quantity, and minimum thresholds.
- **Inventory Management**: Record incoming stock or downward adjustments atomically via Firestore transactions with full immutable stock movement history.
- **Sales Management**: Point-of-sale checkout with automatic totals, live stock validation (blocks overselling), atomic stock deduction, and immutable receipts preserving buying and selling prices at the time of sale.
- **Reports**: Daily, Weekly (7-day), and Monthly (30-day) sales summaries, total units sold, estimated gross profit & margin, payment breakdown, top-selling products, and CSV export.

## Firebase Configuration
This app reads its Firebase config from `firebase-applet-config.json` in the project root, explicitly targeting the configured `firestoreDatabaseId`:

1. **Google Sign-In**: Enabled automatically when provisioned in AI Studio.
2. **Email/Password Sign-In**: In the [Firebase Console](https://console.firebase.google.com/), go to **Authentication → Sign-in method** and enable **Email/Password** if you want shop owners to register with email and password.
3. **Security Rules**: Hardened owner-only rules live in `firestore.rules` and are validated against `@firebase/eslint-plugin-security-rules`. Always review and test rules before broad production rollout.

## Local Development
```bash
npm install
npm run dev
```

To check types and build for production:
```bash
npm run lint
npm run build
```
