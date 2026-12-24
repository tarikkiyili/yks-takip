import { expect, it } from "vitest";
import { DATA_KEY, getData, update } from "@/lib/store";
import { emptyData } from "@/lib/store/defaults";

it("iki sekme aynı anda yazınca iki değişiklik de kalır", () => {
  getData();
  update((data) => ({ ...data, todos: [{ id: "bu", text: "Bu sekme", done: false }] }));
  localStorage.setItem(DATA_KEY, JSON.stringify({ ...emptyData(), todos: [{ id: "öteki", text: "Öteki sekme", done: false }] }));
  window.dispatchEvent(new StorageEvent("storage", { key: DATA_KEY }));
  const ids = (todos: Array<{ id: string }>) => todos.map((item) => item.id).sort();
  expect(ids(getData().todos)).toEqual(["bu", "öteki"]);
  expect(ids(JSON.parse(localStorage.getItem(DATA_KEY)!).todos)).toEqual(["bu", "öteki"]);
});
