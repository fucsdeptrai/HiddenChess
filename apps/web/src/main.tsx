import { createRoot } from "react-dom/client";
import { App } from "./App";

const root = document.getElementById("root");
if (!root) throw new Error("Thiếu vùng hiển thị ứng dụng.");
createRoot(root).render(<App />);
