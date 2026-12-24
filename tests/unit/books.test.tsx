import { act, render, screen, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { BooksPage } from "@/components/pages/books";
import { Toaster } from "@/components/ui/toast";
import { advanceBook } from "@/lib/actions";
import { addDays } from "@/lib/dates";
import { activeDays } from "@/lib/stats";
import { getData, getToday, update } from "@/lib/store";
import type { Book } from "@/lib/store/types";
import { dataWith, TODAY } from "../factory";

vi.mock("next/navigation", () => ({
  useSearchParams: () => new URLSearchParams(), usePathname: () => "/kaynaklar", useRouter: () => ({ push: vi.fn() }),
}));

const book = (change: Partial<Book> = {}): Book =>
  ({ id: "k", subjectId: "tyt-matematik", name: "Soru bankası", unit: "sayfa", total: 25, done: 0, last: null, createdAt: 1, ...change });

describe("kaynak ilerletme", () => {
  it("toplamı aşmaz, sıfırın altına inmez, çalışılan gün olur", () => {
    let data = advanceBook(dataWith({ books: [book({ done: 20 })] }), "k", 10, TODAY);
    expect(data.books[0]).toMatchObject({ done: 25, last: TODAY });
    expect(activeDays(data).has(TODAY)).toBe(true);
    data = advanceBook(data, "k", -100, addDays(TODAY, 1));
    expect(data.books[0]).toMatchObject({ done: 0, last: TODAY });
  });
});

describe("kaynaklar sayfası", () => {
  beforeEach(() => act(() => update(() => dataWith())));

  it("biten toplamı aşamaz; ekler, ilerletir, geri alır", async () => {
    render(<><BooksPage /><Toaster /></>);
    await userEvent.click(screen.getByRole("button", { name: "İlk kaynağını ekle" }));
    const sheet = within(await screen.findByRole("dialog"));
    await userEvent.type(sheet.getByLabelText("Kaynak adı"), "Paragraf");
    await userEvent.type(sheet.getByLabelText("Toplam test"), "2");
    await userEvent.type(sheet.getByLabelText("Biten"), "3");
    await userEvent.click(sheet.getByRole("button", { name: "Kaydet" }));
    expect(getData().books).toEqual([]);
    await userEvent.clear(sheet.getByLabelText("Biten"));
    await userEvent.type(sheet.getByLabelText("Biten"), "1");
    await userEvent.click(sheet.getByRole("button", { name: "Kaydet" }));
    expect(getData().books[0]).toMatchObject({ name: "Paragraf", unit: "test", total: 2, done: 1, last: null });

    await userEvent.click(screen.getByRole("button", { name: "Paragraf: 1 test ilerlet" }));
    expect(getData().books[0]).toMatchObject({ done: 2, last: getToday() });
    await userEvent.click(screen.getByRole("button", { name: "Geri al" }));
    expect(getData().books[0]).toMatchObject({ done: 1, last: null });
  });
  it("sınava bir haftadan az kala günlük hız yazar", () => {
    act(() => update(() => {
      const data = dataWith({ books: [book({ total: 10 })] });
      return { ...data, profile: { ...data.profile, examDay: addDays(getToday(), 3) } };
    }));
    render(<BooksPage />);
    expect(screen.getByText(/günde 4/)).toBeInTheDocument();
  });
});
