import { provideZonelessChangeDetection } from "@angular/core";
import { ComponentFixture, TestBed } from "@angular/core/testing";
import { MAT_DIALOG_DATA, MatDialogRef } from "@angular/material/dialog";
import { describe, expect, it, Mock, vi } from "vitest";

import { ConfirmDialogComponent } from "./confirm-dialog.component";

interface ConfirmData {
  title?: string;
  msg?: string;
  cancel?: string;
  confirm?: string;
}

describe("ConfirmDialogComponent", () => {
  let component: ConfirmDialogComponent;
  let fixture: ComponentFixture<ConfirmDialogComponent>;
  let dialogRef: { close: Mock };

  function setup(data: ConfirmData = { title: "Delete?" }) {
    dialogRef = { close: vi.fn() };
    TestBed.configureTestingModule({
      imports: [ConfirmDialogComponent],
      providers: [
        provideZonelessChangeDetection(),
        { provide: MatDialogRef, useValue: dialogRef },
        { provide: MAT_DIALOG_DATA, useValue: data },
      ],
    });
    fixture = TestBed.createComponent(ConfirmDialogComponent);
    component = fixture.componentInstance;
    fixture.detectChanges();
  }

  function element(): HTMLElement {
    return fixture.nativeElement as HTMLElement;
  }

  function buttons(): HTMLButtonElement[] {
    return Array.from(element().querySelectorAll("button"));
  }

  it("should create", () => {
    setup();
    expect(component).toBeTruthy();
  });

  it("should render the title", () => {
    setup({ title: "Delete?" });
    expect(element().querySelector("h1")?.textContent?.trim()).toBe("Delete?");
  });

  it("should not render the content without message", () => {
    setup({ title: "Delete?" });
    expect(element().querySelector("mat-dialog-content")).toBeNull();
  });

  it("should render the message", () => {
    setup({ title: "Delete?", msg: "This cannot be undone" });
    expect(
      element().querySelector("mat-dialog-content")?.textContent?.trim(),
    ).toBe("This cannot be undone");
  });

  it("should use the default button labels", () => {
    setup();
    expect(buttons().map((b) => b.textContent?.trim())).toEqual([
      "Cancelar",
      "Confirmar",
    ]);
  });

  it("should use the button labels from the data", () => {
    setup({ title: "Delete?", cancel: "No", confirm: "Yes" });
    expect(buttons().map((b) => b.textContent?.trim())).toEqual(["No", "Yes"]);
  });

  it("should close without result on cancel", () => {
    setup();
    buttons()[0].click();
    expect(dialogRef.close).toHaveBeenCalledOnce();
    expect(dialogRef.close.mock.calls[0][0]).toBeFalsy();
  });

  it("should close with true on confirm", () => {
    setup();
    buttons()[1].click();
    expect(dialogRef.close).toHaveBeenCalledExactlyOnceWith(true);
  });
});
