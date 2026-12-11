// @vitest-environment jsdom
import { cleanup, fireEvent, render, screen } from "@testing-library/react";
import { afterEach, expect, it, vi } from "vitest";
import { rememberedName, rememberName } from "./player-name";
import { RenameSeat } from "./RenameSeat";

afterEach(cleanup);

it("rename updates the seat row: Enter saves the trimmed name (#218)", () => {
  const onRename = vi.fn();
  render(<RenameSeat name="Guest 1" onRename={onRename} />);
  fireEvent.click(screen.getByRole("button", { name: "Rename yourself" }));
  const input = screen.getByLabelText("Your name") as HTMLInputElement;
  expect(input.maxLength).toBe(24);
  fireEvent.change(input, { target: { value: "  Ana  " } });
  fireEvent.keyDown(input, { key: "Enter" });
  expect(onRename).toHaveBeenCalledWith("Ana");
  expect(screen.queryByLabelText("Your name")).toBeNull();
});

it("Esc cancels, and an empty name sends nothing (#218)", () => {
  const onRename = vi.fn();
  render(<RenameSeat name="Guest 1" onRename={onRename} />);
  fireEvent.click(screen.getByRole("button", { name: "Rename yourself" }));
  fireEvent.change(screen.getByLabelText("Your name"), { target: { value: "Zed" } });
  fireEvent.keyDown(screen.getByLabelText("Your name"), { key: "Escape" });
  expect(onRename).not.toHaveBeenCalled();
  fireEvent.click(screen.getByRole("button", { name: "Rename yourself" }));
  fireEvent.change(screen.getByLabelText("Your name"), { target: { value: "  " } });
  fireEvent.keyDown(screen.getByLabelText("Your name"), { key: "Enter" });
  expect(onRename).not.toHaveBeenCalled();
});

it("remembered name is kept, trimmed, and an empty one leaves the old name (#218)", () => {
  localStorage.clear();
  expect(rememberedName()).toBe("");
  rememberName("  Ana ");
  expect(rememberedName()).toBe("Ana");
  rememberName("   ");
  expect(rememberedName()).toBe("Ana");
});
