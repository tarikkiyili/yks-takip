"use client";

import { Plus, X } from "lucide-react";
import { useState } from "react";
import { IconButton } from "@/components/ui/button";
import { CheckCircle } from "@/components/ui/fields";
import { Card } from "@/components/ui/surface";
import { toast } from "@/components/ui/toast";
import { putItem } from "@/lib/actions";
import { newId, removeWithUndo, update, useData } from "@/lib/store";
import { cn } from "@/lib/utils";

export function Todos() {
  const { todos } = useData();
  const [text, setText] = useState("");
  return (
    <Card>
      <form
        className="flex items-center gap-2 py-1.5 pl-4 pr-2"
        onSubmit={(event) => {
          event.preventDefault();
          if (!text.trim()) return;
          update((data) => putItem(data, "todos", { id: newId(), text: text.trim().slice(0, 200), done: false }));
          setText("");
        }}
      >
        <input
          value={text} onChange={(event) => setText(event.target.value)} maxLength={200}
          aria-label="Yeni madde" placeholder="Madde ekle"
          className="h-11 min-w-0 flex-1 bg-transparent outline-none placeholder:text-ink-3"
        />
        <IconButton type="submit" label="Maddeyi ekle" variant="tinted" disabled={!text.trim()}><Plus /></IconButton>
      </form>
      {todos.length > 0 && (
        <ul className="rows shadow-[0_-0.5px_0_var(--line)]">
          {todos.map((todo) => (
            <li key={todo.id} className="flex min-h-12 items-center gap-3 py-1 pl-4 pr-2">
              <CheckCircle
                checked={todo.done} label={todo.text}
                onChange={(done) => update((data) => putItem(data, "todos", { ...todo, done }))}
              />
              <span className={cn("t-sub min-w-0 flex-1 break-words", todo.done && "text-ink-2 line-through")}>{todo.text}</span>
              <IconButton label={`${todo.text} maddesini sil`} variant="plain" className="text-ink-3" onClick={() => toast("Madde silindi", removeWithUndo("todos", todo.id))}>
                <X />
              </IconButton>
            </li>
          ))}
        </ul>
      )}
    </Card>
  );
}
