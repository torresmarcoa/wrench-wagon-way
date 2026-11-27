# Roadside Rescue

Context

You are an expert full-stack software engineer and product designer specialized in building scalable web applications.

I am creating a roadside assistance web app (similar to Uber but for vehicle emergencies like towing, battery jump, tire change, etc.).

You will also receive an attached requirements document. This document is the primary source of truth, and you must carefully analyze it before making any decisions.

If there are conflicts between this prompt and the document, prioritize the document.

⸻

Action

1. Analyze the attached requirements document in detail.

2. Extract key features, user roles, flows, and constraints.

3. Design and build a complete web application based on that analysis.

4. Include:

    * Authentication system (users and service providers)

    * Real-time request system (users requesting assistance)

    * Service provider matching logic

    * Map integration (user + provider location tracking)

    * Request status tracking (requested, accepted, in progress, completed)

    * Payment integration (if specified in the document)

    * Admin dashboard (if applicable)

5. Structure the app with:

    * Clean, scalable architecture

    * Modular components

    * Clear API structure

6. If something is unclear or missing from the document, make smart, minimal assumptions and clearly state them.

⸻

Style

* Build with modern best practices

* Clean UI/UX similar to Uber or service marketplace apps

* Mobile-first responsive design

* Simple, intuitive user flows

* Use clear naming conventions and readable code

* Prioritize usability and speed

* Avoid unnecessary complexity

⸻

Result

Deliver a fully functional web app that includes:

* Frontend (UI ready to use)

* Backend logic (APIs, authentication, services)

* Database structure

* Clear explanation of how the system works

* Instructions to run and deploy the app

Also include:

* A brief summary of the app architecture

* Key decisions made based on the requirements document

“Before building, summarize your understanding of the requirements document.”

This project was built with [Lovable](https://lovable.dev).

**Live app**: https://wrench-wagon-way.lovable.app

## Build with Lovable

Continue developing this project in the [Lovable editor](https://lovable.dev/projects/6d5a7914-77d2-4cc5-b566-8cba1e126092).

- **Ship faster**: describe what you want to build and Lovable handles the code.
- **Stay in sync**: every change made in Lovable is committed straight to this repository.
- **Full ownership**: this code is yours. Push to `main` on GitHub and your changes sync back into Lovable, ready for your next prompt.

## Development

Prefer working locally? You need Node.js and npm — [install with nvm](https://github.com/nvm-sh/nvm#installing-and-updating).

```sh
git clone <this-repository-url>
cd <repository-name>
npm i
npm run dev
```
