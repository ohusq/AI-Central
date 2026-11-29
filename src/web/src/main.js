import "highlight.js/styles/github-dark.min.css";
import "./style.css";

import { mount } from "svelte";
import App from "./App.svelte";

// Every tool file registers itself when it is imported. Adding a new
// src/tools/tool-*.js file is therefore enough — no import list to maintain.
import.meta.glob("./tools/tool-*.js", { eager: true });

const app = mount(App, {
  target: document.getElementById("app"),
});

export default app;
