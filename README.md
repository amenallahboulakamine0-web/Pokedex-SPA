# Pokédex SPA & Team Builder

A modern, responsive Single Page Application (SPA) built entirely with Vanilla JavaScript. This project consumes the [PokéAPI](https://pokeapi.co/) to display Pokémon data, offering advanced search capabilities, dynamic filtering, and a persistent team-building feature.

## Features

* **Single Page Application (SPA):** Seamless navigation between the Pokédex and the Team views without page reloads using a custom hash-based router.
* **Smart Search & Filtering:** Live search with debouncing for performance, plus dynamic type filtering.
* **Team Builder:** Add up to 6 unique Pokémon to your team. Selections are persisted across sessions using `localStorage`.
* **Performance Optimized:** * Implements in-memory API caching to minimize redundant network requests.
  * Loading skeletons provide visual feedback during asynchronous fetching.
* **Responsive UI & Theming:** Mobile-first layout using Bootstrap 5 grid system, complete with a functional Light/Dark mode toggle.
* **Detailed Stats Modal:** Click on any Pokémon to view their official artwork, physical traits, and a visual breakdown of their base stats.

## Built With

* **HTML5 & CSS3:** Semantic markup and custom CSS variables for theming.
* **Vanilla JavaScript (ES6+):** Utilizes native ES6 Modules, async/await, and the Fetch API. No front-end frameworks (like React or Vue) were used.
* **Bootstrap 5:** For rapid UI component styling and responsive grid layouts.
* **PokéAPI:** The RESTful API powering the Pokémon data.

## Project Structure

The application follows a modular architecture, separating logic by domain:

```text
pokedex-spa/
│── index.html
│── css/
│   └── style.css
└── js/
    ├── app.js       # App initialization and hash-based routing
    ├── api.js       # Fetch logic, API endpoints, and data caching
    ├── state.js     # Team management, validation, and localStorage
    ├── ui.js        # DOM manipulation, skeleton loaders, and modal logic
    └── utils.js     # Helper functions (debounce, string formatting)
