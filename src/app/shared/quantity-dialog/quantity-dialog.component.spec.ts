import { provideZonelessChangeDetection } from "@angular/core";
import { ComponentFixture, TestBed } from "@angular/core/testing";
import { MAT_DIALOG_DATA, MatDialogRef } from "@angular/material/dialog";
import { BehaviorSubject } from "rxjs";
import { describe, expect, it, Mock, vi } from "vitest";

import {
  QuantityDialogComponent,
  QuantityDialogData,
} from "./quantity-dialog.component";
import { KeypadService } from "@app/services";

describe("QuantityDialogComponent", () => {
  let component: QuantityDialogComponent;
  let fixture: ComponentFixture<QuantityDialogComponent>;
  let dialogRef: { close: Mock };
  let currentKey$: BehaviorSubject<string>;

  async function setup(data: QuantityDialogData = {}) {
    dialogRef = { close: vi.fn() };
    currentKey$ = new BehaviorSubject<string>("");
    TestBed.configureTestingModule({
      imports: [QuantityDialogComponent],
      providers: [
        provideZonelessChangeDetection(),
        { provide: MatDialogRef, useValue: dialogRef },
        { provide: MAT_DIALOG_DATA, useValue: data },
        {
          provide: KeypadService,
          useValue: { currentKey: currentKey$, handleKeyboardEvent: vi.fn() },
        },
      ],
    });
    fixture = TestBed.createComponent(QuantityDialogComponent);
    component = fixture.componentInstance;
    fixture.detectChanges();
    await fixture.whenStable();
  }

  function element(): HTMLElement {
    return fixture.nativeElement as HTMLElement;
  }

  function display(): string {
    return element().querySelector(".quantity")?.textContent?.trim() ?? "";
  }

  function submitButton(): HTMLButtonElement {
    return element().querySelector("mat-dialog-actions button")!;
  }

  function keypadButton(label: string): HTMLButtonElement {
    return Array.from(
      element().querySelectorAll<HTMLButtonElement>("app-keypad button"),
    ).find((b) => b.textContent?.trim() === label)!;
  }

  function press(...labels: string[]) {
    for (const label of labels) {
      keypadButton(label).click();
    }
    fixture.detectChanges();
  }

  it("should create", async () => {
    await setup();
    expect(component).toBeTruthy();
  });

  describe("labels", () => {
    it("should not render a title without title in the data", async () => {
      await setup();
      expect(component.title()).toBeUndefined();
      expect(element().querySelector("h2")).toBeNull();
    });

    it("should render the title from the data", async () => {
      await setup({ title: "Cantidad" });
      expect(element().querySelector("h2")?.textContent?.trim()).toBe(
        "Cantidad",
      );
    });

    it("should use the default command label", async () => {
      await setup();
      expect(component.cmdLabel()).toBe("Actualizar");
      expect(submitButton().textContent?.trim()).toBe("Actualizar");
    });

    it("should use the command label from the data", async () => {
      await setup({ label: "Agregar" });
      expect(submitButton().textContent?.trim()).toBe("Agregar");
    });
  });

  describe("keypad", () => {
    it("should configure the keypad with bottom clear only", async () => {
      await setup();
      expect(keypadButton("00")).toBeUndefined();
      const clearButtons = element().querySelectorAll(
        "app-keypad button mat-icon",
      );
      expect(clearButtons.length).toBe(1);
    });

    it("should start empty and invalid without quantity", async () => {
      await setup();
      expect(component.quantityDisplay()).toBe("");
      expect(display()).toBe("");
      expect(component.valid()).toBe(false);
      expect(submitButton().disabled).toBe(true);
    });

    it("should show the quantity from the data", async () => {
      await setup({ quantity: 5 });
      expect(component.quantityDisplay()).toBe("5");
      expect(display()).toBe("5");
    });

    it("should append the pressed digits", async () => {
      await setup();
      press("1", "2");
      expect(display()).toBe("12");
      expect(component.quantity).toBe(12);
      expect(component.valid()).toBe(true);
      expect(submitButton().disabled).toBe(false);
    });

    it("should append to the quantity from the data", async () => {
      await setup({ quantity: 5 });
      press("3");
      expect(display()).toBe("53");
      expect(component.quantity).toBe(53);
    });

    it("should clear the quantity", async () => {
      await setup();
      press("4", "2");
      element()
        .querySelector<HTMLElement>("app-keypad button mat-icon")!
        .closest("button")!
        .click();
      fixture.detectChanges();
      expect(display()).toBe("");
      expect(component.quantity).toBe(0);
      expect(submitButton().disabled).toBe(true);
    });

    it("should remove the last digit on Backspace from the keyboard", async () => {
      await setup();
      press("4", "2");
      currentKey$.next("Backspace");
      fixture.detectChanges();
      expect(display()).toBe("4");
      expect(component.quantity).toBe(4);
    });

    it("should ignore Backspace on an empty quantity", async () => {
      await setup();
      component.setQuantity("Backspace");
      fixture.detectChanges();
      expect(display()).toBe("");
      expect(component.quantity).toBe(0);
    });

    it("should be invalid for zero", async () => {
      await setup();
      press("0");
      expect(display()).toBe("0");
      expect(component.valid()).toBe(false);
      expect(submitButton().disabled).toBe(true);
    });
  });

  describe("register", () => {
    it("should close with the entered quantity", async () => {
      await setup();
      press("7");
      submitButton().click();
      expect(dialogRef.close).toHaveBeenCalledExactlyOnceWith(7);
    });

    it("should close with the changed quantity from the data", async () => {
      await setup({ quantity: 2 });
      press("5");
      submitButton().click();
      expect(dialogRef.close).toHaveBeenCalledExactlyOnceWith(25);
    });

    // quantity is not initialized from data.quantity: the button stays
    // disabled and register() would close with 0 (see report)
    it.todo("should be valid and close with the quantity from the data");
  });
});
