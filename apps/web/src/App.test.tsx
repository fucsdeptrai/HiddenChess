import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { expect, test } from "vitest";
import { App } from "./App";

test("Q01 · Trang khởi động hiển thị tiếng Việt", () => {
  expect(renderToStaticMarkup(createElement(App))).toContain("Cờ vua úp");
});
