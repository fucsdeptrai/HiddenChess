import { language } from "./language";
import { createRoot } from "react-dom/client";
import { App } from "./App";

document.documentElement.lang = language;
const root = document.getElementById("root");
if (!root) throw new Error("Thiếu vùng hiển thị ứng dụng.");
createRoot(root).render(<App />);
