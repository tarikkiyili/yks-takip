import { Toaster } from "@/components/ui/toast";
import { fireEvent, render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { useState } from "react";
import { describe, expect, it, vi } from "vitest";
import { CheckCircle, DayInput, DiplomaInput, Field, NetInput, NumberInput, Segmented, Stepper, Switch } from "@/components/ui/fields";

function Net({ onValue, ...props }: { onValue: (value: number | null) => void; max: number; min?: number; decimals?: number }) {
  const [value, setValue] = useState<number | null>(null);
  return <NumberInput aria-label="Net" value={value} onChange={(next) => { setValue(next); onValue(next); }} {...props} />;
}

describe("sayı alanı", () => {
  it("virgül ve noktayı ondalık sayar", async () => {
    const onValue = vi.fn();
    render(<Net max={40} decimals={2} onValue={onValue} />);
    await userEvent.type(screen.getByLabelText("Net"), "28,75");
    expect(onValue).toHaveBeenLastCalledWith(28.75);
    await userEvent.clear(screen.getByLabelText("Net"));
    expect(onValue).toHaveBeenLastCalledWith(null);
    await userEvent.type(screen.getByLabelText("Net"), "3.5");
    expect(onValue).toHaveBeenLastCalledWith(3.5);
  });
  it("en büyük değeri aşmaz, harf ve eksi kabul etmez", async () => {
    const onValue = vi.fn();
    render(<Net max={40} onValue={onValue} />);
    await userEvent.type(screen.getByLabelText("Net"), "-a55");
    expect(onValue).toHaveBeenLastCalledWith(40);
    expect(screen.getByLabelText("Net")).toHaveValue("40");
  });
  it("en küçük değer yazarken değil, çıkarken uygulanır", async () => {
    const onValue = vi.fn();
    render(<Net max={100} min={50} onValue={onValue} />);
    await userEvent.type(screen.getByLabelText("Net"), "8");
    expect(onValue).toHaveBeenLastCalledWith(8);
    await userEvent.tab();
    expect(onValue).toHaveBeenLastCalledWith(50);
  });
});

describe("denetimler", () => {
  it("adımlayıcı katlara oturur ve sınırda durur", async () => {
    const onChange = vi.fn();
    render(<Stepper label="Süre" value={45} onChange={onChange} min={30} max={60} step={30} />);
    await userEvent.click(screen.getByLabelText("Süre: artır"));
    expect(onChange).toHaveBeenLastCalledWith(60);
    await userEvent.click(screen.getByLabelText("Süre: azalt"));
    expect(onChange).toHaveBeenLastCalledWith(30);
  });
  it("parçalı seçim ok tuşlarıyla değişir", async () => {
    const onChange = vi.fn();
    render(<Segmented label="Tür" value="a" onChange={onChange} options={[{ value: "a", label: "A" }, { value: "b", label: "B" }]} />);
    await userEvent.click(screen.getByLabelText("B"));
    expect(onChange).toHaveBeenCalledWith("b");
    expect(screen.getByRole("radiogroup", { name: "Tür" })).toBeInTheDocument();
  });
  it("anahtar ve onay durumunu duyurur", async () => {
    const onChange = vi.fn();
    render(<><Switch label="Ses" checked onChange={onChange} /><CheckCircle label="Bitti" checked={false} onChange={onChange} /></>);
    expect(screen.getByRole("switch", { name: "Ses" })).toBeChecked();
    await userEvent.click(screen.getByRole("checkbox", { name: "Bitti" }));
    expect(onChange).toHaveBeenLastCalledWith(true);
  });
  it("alan hatası girişe bağlanır", () => {
    render(<Field label="Ad" error="Boş bırakma">{(props) => <input {...props} />}</Field>);
    expect(screen.getByLabelText("Ad")).toHaveAccessibleDescription("Boş bırakma");
    expect(screen.getByLabelText("Ad")).toBeInvalid();
  });
});

describe("net alanı", () => {
  function Nets({ start = null, onValue }: { start?: number | null; onValue: (value: number | null) => void }) {
    const [value, setValue] = useState<number | null>(start);
    return <><NetInput aria-label="Net" questions={6} value={value} onChange={(next) => { setValue(next); onValue(next); }} /><Toaster /></>;
  }
  it("6 soruda 5,25 kaydedilmez, çıkarken 5 yazılır ve nedeni söylenir", async () => {
    const onValue = vi.fn();
    render(<Nets onValue={onValue} />);
    await userEvent.type(screen.getByLabelText("Net"), "5,25");
    expect(onValue).toHaveBeenLastCalledWith(5);
    expect(onValue).not.toHaveBeenCalledWith(5.25);
    await userEvent.tab();
    expect(screen.getByLabelText("Net")).toHaveValue("5");
    expect(screen.getByText("6 soruda 5,25 net çıkmaz, 5 yazıldı")).toBeInTheDocument();
  });
  it("eksi nete dokunup geçmek değeri sıfırlamaz", async () => {
    const onValue = vi.fn();
    render(<Nets start={-1} onValue={onValue} />);
    await userEvent.click(screen.getByLabelText("Net"));
    await userEvent.tab();
    expect(onValue).not.toHaveBeenCalled();
  });
});

describe("diploma ve gün alanı", () => {
  it("50'nin altındaki diploma notu 50'ye çıkar", async () => {
    function Diploma() {
      const [value, setValue] = useState<number | null>(null);
      return <><DiplomaInput aria-label="Diploma notu" value={value} onChange={setValue} /><Toaster /></>;
    }
    render(<Diploma />);
    await userEvent.type(screen.getByLabelText("Diploma notu"), "4,2");
    await userEvent.tab();
    expect(screen.getByLabelText("Diploma notu")).toHaveValue("50");
  });
  it("yarım yıl, ileri gün ve boş değer dışarı verilmez", () => {
    const onChange = vi.fn();
    render(<DayInput aria-label="Gün" value="2026-12-20" max="2026-12-23" onChange={onChange} />);
    const input = screen.getByLabelText("Gün");
    for (const value of ["0002-12-20", "2026-12-24", ""]) fireEvent.change(input, { target: { value } });
    expect(onChange).not.toHaveBeenCalled();
    fireEvent.blur(input);
    expect(input).toHaveValue("2026-12-20");
    fireEvent.change(input, { target: { value: "2026-12-21" } });
    expect(onChange).toHaveBeenLastCalledWith("2026-12-21");
  });
});
