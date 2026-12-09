# The Jungle Cook

The Jungle Cook is a responsive recipe website built with Vite, JavaScript, SCSS, Firebase Authentication, Cloud Firestore, and Firebase Storage. The visual design follows the supplied Figma phone, tablet, and laptop screens.

## What the app does

- Shows a home page and a recipe browser that reads the starter recipes from the local JSON file `src/data/recipes.json`.
- Lets visitors search recipes and filter by category, then open a recipe to read its description, ingredients, and instructions.
- Lets people create an account, sign in, and sign out with Firebase Authentication.
- Lets signed-in cooks create recipes with a photo, edit their own recipes, and delete them.
- Saves each custom recipe in the Firestore `recipes` collection. A record includes its name, description, time, servings, category, ingredient list, instruction list, photo URL, and owner ID.
- Uploads recipe photos to a user-specific folder in Firebase Storage.
- Shows loading indicators and helpful messages for Firebase errors, upload failures, and missing recipe data.
- Uses responsive layouts and a collapsible menu for phone, tablet, and desktop screens.

## How recipe data works

The built-in recipes are read from `src/data/recipes.json`, so the public browser can open them without a Firebase login. Custom recipes are created and read from Firestore after sign-in. Each custom record contains the signed-in Firebase user ID in `ownerId`; the Firestore rules allow only that owner to read, change, or delete it. Photos are stored in Firebase Storage at `recipes/{userId}/...`, with rules that limit access to that signed-in user.

## Requirements

- Node.js 20 or newer
- A Firebase project with a registered Web app
- Email/Password enabled in Firebase Authentication
- Cloud Firestore created
- Firebase Storage enabled

## Firebase setup

The supplied starter project includes a local Firebase configuration file, but `.env` is ignored by Git and is intentionally not included in the project ZIP. If you need to configure another computer:

1. Copy `.env.example` to `.env` in the project root.
2. In the Firebase Console, open **Project settings → General → Your apps** and copy the web app values into the matching `VITE_FIREBASE_*` fields.
3. In **Authentication → Sign-in method**, enable **Email/Password**.
4. Create a **Cloud Firestore** database and enable **Storage**.
5. Publish the rules in `firestore.rules` and `storage.rules` from the Firebase Console, or use the Firebase CLI after selecting your project:

   ```bash
   firebase login
   firebase use --add
   firebase deploy --only firestore:rules,storage
   ```

Do not commit `.env`. The Firebase web app values identify the project and are used by the browser app; Firestore and Storage security rules protect the data.

## Run locally

From this folder, install the dependencies and start Vite:

```bash
npm install
npm run dev
```

Open the local URL shown in the terminal. For a production build, run:

```bash
npm run build
npm run preview
```

Vite writes the static website to `dist/`.

## Main routes

- `#home` — landing page
- `#browse` — locally stored recipe browser
- `#login` — login and registration
- `#create` — create a recipe (requires sign-in)
- `#your-recipes` — read your Firestore recipes (requires sign-in)
- `#recipe/{id}` — view a built-in or owned recipe
- `#edit/{id}` — edit one of your recipes (requires sign-in)

## Deployment

Build the website with `npm run build`, then upload the **contents of `dist/`** to the Jungle Cook folder on Web4. The existing course deployment address is [Jungle Cook on Web4](https://in-info-web4.luddy.indianapolis.iu.edu/~kaadamso/newm315AdvWebDev/JungleCook/dist/#home).

The existing course repository is [kadamson1220/jungleCook on GitHub](https://github.com/kadamson1220/jungleCook). Keep the repository public for the assignment, and do not add `.env` to the commit. The README's Web4 address is the deployment target; replace it if your instructor assigns a different Web4 location.

To update that repository from a computer with GitHub access, clone the repository, copy the updated project files into that checkout (leave out `.env`, `node_modules/`, and `dist/`), then commit and push:

```bash
git clone https://github.com/kadamson1220/jungleCook.git
# Copy the updated project files into the cloned jungleCook folder.
git add .
git commit -m "Complete Jungle Cook recipe features"
git push
```

Upload the built `dist/` contents to the existing Web4 path after running `npm run build`. The deployed site uses Firebase for authentication, Firestore, and image uploads; publish the included rules to the same Firebase project before demonstrating it.

## Project files

- `src/main.js` — routes, auth actions, Firestore reads/writes, Storage uploads, and user feedback
- `src/model.js` — hash route selection and screen rendering
- `src/pages/` — home, authentication, browse, recipe detail, and recipe forms
- `src/data/recipes.json` — local sample recipe data
- `src/scss/` — shared styling and responsive breakpoints
- `firestore.rules` and `storage.rules` — owner-only data and image access
