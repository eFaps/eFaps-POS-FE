import { provideZonelessChangeDetection } from "@angular/core";
import { ComponentFixture, TestBed } from "@angular/core/testing";
import { BehaviorSubject } from "rxjs";
import { beforeEach, describe, expect, it, Mock, vi } from "vitest";

import { KeypadComponent } from "./keypad.component";
import { KeypadService } from "@app/services";

interface SetupOptions {
  showTopClear?: boolean;
  showBottomClear?: boolean;
  showDoubleZero?: boolean;
  allowedKeys?: string[];
}

describe("KeypadComponent", () => {
  let component: KeypadComponent;
  let fixture: ComponentFixture<KeypadComponent>;
  let currentKey$: BehaviorSubject<string>;
  let keypadService: {
    currentKey: BehaviorSubject<string>;
    handleKeyboardEvent: Mock;
  };
  let emitted: string[];

  function setup(options: SetupOptions = {}) {
    currentKey$ = new BehaviorSubject<string>("");
    keypadService = {
      currentKey: currentKey$,
      handleKeyboardEvent: vi.fn(),
    };
    TestBed.configureTestingModule({
      imports: [KeypadComponent],
      providers: [
        provideZonelessChangeDetection(),
        { provide: KeypadService, useValue: keypadService },
      ],
    });
    fixture = TestBed.createComponent(KeypadComponent);
    component = fixture.componentInstance;
    for (const [name, value] of Object.entries(options)) {
      fixture.componentRef.setInput(name, value);
    }
    emitted = [];
    component.key.subscribe((value: string) => emitted.push(value));
    fixture.detectChanges();
  }

  function buttons(): HTMLButtonElement[] {
    return Array.from(
      (fixture.nativeElement as HTMLElement).querySelectorAll("button"),
    );
  }

  function button(label: string): HTMLButtonElement | undefined {
    return buttons().find((b) => b.textContent?.trim() === label);
  }

  function clearButtons(): HTMLButtonElement[] {
    return buttons().filter((b) => b.querySelector("mat-icon") != null);
  }

  describe("defaults", () => {
    beforeEach(() => setup());

    it("should create", () => {
      expect(component).toBeTruthy();
    });

    it("should render the digits, the top clear and the double zero", () => {
      for (const digit of ["0", "1", "2", "3", "4", "5", "6", "7", "8", "9"]) {
        expect(button(digit)).toBeDefined();
      }
      expect(button("00")).toBeDefined();
      expect(clearButtons().length).toBe(1);
      expect(buttons().length).toBe(12);
    });

    it("should emit the number of the clicked button", () => {
      button("7")!.click();
      button("0")!.click();
      button("00")!.click();
      clearButtons()[0].click();
      expect(emitted).toEqual(["7", "0", "00", "clear"]);
    });

    it("should skip the initial key of the keypad service", () => {
      expect(emitted).toEqual([]);
    });

    it("should emit keys from the keypad service", () => {
      currentKey$.next("5");
      currentKey$.next("Backspace");
      expect(emitted).toEqual(["5", "Backspace"]);
    });

    it("should forward document keydown events to the keypad service", () => {
      const event = new KeyboardEvent("keydown", { key: "3" });
      document.dispatchEvent(event);
      expect(keypadService.handleKeyboardEvent).toHaveBeenCalledExactlyOnceWith(
        event,
        [],
      );
    });

    it("should unsubscribe from the keypad service on destroy", () => {
      expect(currentKey$.observed).toBe(true);
      fixture.destroy();
      expect(currentKey$.observed).toBe(false);
      currentKey$.next("5");
      expect(emitted).toEqual([]);
    });
  });

  describe("inputs", () => {
    it("should hide the top clear button", () => {
      setup({ showTopClear: false });
      expect(clearButtons().length).toBe(0);
      expect(buttons().length).toBe(11);
    });

    it("should show the bottom clear button", () => {
      setup({ showTopClear: false, showBottomClear: true });
      expect(clearButtons().length).toBe(1);
      clearButtons()[0].click();
      expect(emitted).toEqual(["clear"]);
    });

    it("should show both clear buttons", () => {
      setup({ showBottomClear: true });
      expect(clearButtons().length).toBe(2);
    });

    it("should hide the double zero button", () => {
      setup({ showDoubleZero: false });
      expect(button("00")).toBeUndefined();
      expect(buttons().length).toBe(11);
    });

    it("should pass the allowed keys to the keypad service", () => {
      setup({ allowedKeys: ["Backspace"] });
      const event = new KeyboardEvent("keydown", { key: "Backspace" });
      document.dispatchEvent(event);
      expect(keypadService.handleKeyboardEvent).toHaveBeenCalledExactlyOnceWith(
        event,
        ["Backspace"],
      );
    });

    it("should update when the inputs change", () => {
      setup();
      fixture.componentRef.setInput("showDoubleZero", false);
      fixture.componentRef.setInput("showTopClear", false);
      fixture.detectChanges();
      expect(button("00")).toBeUndefined();
      expect(clearButtons().length).toBe(0);
    });
  });
});
