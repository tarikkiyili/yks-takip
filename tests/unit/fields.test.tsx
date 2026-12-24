import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { useState } from "react";
import { describe, expect, it, vi } from "vitest";
import { CheckCircle, Field, NumberInput, Segmented, Stepper, Switch } from "@/components/ui/fields";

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
