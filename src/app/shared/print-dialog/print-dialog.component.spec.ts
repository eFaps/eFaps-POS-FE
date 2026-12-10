import { provideZonelessChangeDetection } from "@angular/core";
import { ComponentFixture, TestBed } from "@angular/core/testing";
import { MAT_DIALOG_DATA, MatDialogRef } from "@angular/material/dialog";
import { By } from "@angular/platform-browser";
import { PrintResponse, PrintService } from "@efaps/pos-library";
import { Observable, of } from "rxjs";
import { afterEach, describe, expect, it, Mock, vi } from "vitest";

import { PrintDisplayComponent } from "../print-display/print-display.component";
import { PrintDialogComponent } from "./print-dialog.component";

describe("PrintDialogComponent", () => {
  let component: PrintDialogComponent;
  let fixture: ComponentFixture<PrintDialogComponent>;
  let dialogRef: { close: Mock };
  let printService: { getPreview: Mock };

  function setup(data: Observable<PrintResponse[]>) {
    dialogRef = { close: vi.fn() };
    printService = { getPreview: vi.fn() };
    TestBed.configureTestingModule({
      imports: [PrintDialogComponent],
      providers: [
        provideZonelessChangeDetection(),
        { provide: PrintService, useValue: printService },
        { provide: MatDialogRef, useValue: dialogRef },
        { provide: MAT_DIALOG_DATA, useValue: data },
      ],
    });
    fixture = TestBed.createComponent(PrintDialogComponent);
    component = fixture.componentInstance;
    fixture.detectChanges();
  }

  function printDisplay(): PrintDisplayComponent {
    return fixture.debugElement.query(By.directive(PrintDisplayComponent))
      .componentInstance as PrintDisplayComponent;
  }

  afterEach(() => {
    vi.useRealTimers();
  });

  it("should create", () => {
    setup(of([]));
    expect(component).toBeTruthy();
  });

  it("should pass the dialog ref to the print display", () => {
    setup(of([]));
    expect(printDisplay().dialogRef()).toBe(dialogRef);
  });

  it("should pass the data to the print display", () => {
    setup(of([]));
    expect(printDisplay().showEmptyMsg()).toBe(true);
    expect(
      (fixture.nativeElement as HTMLElement).querySelector("h2")?.textContent,
    ).toBe("No se imprimió nada");
  });

  it("should close the dialog 5s after a successful print", () => {
    vi.useFakeTimers();
    setup(
      of([
        {
          key: "K1",
          printer: { oid: "PRN", name: "Printer", type: "PHYSICAL" },
        },
      ]),
    );
    expect(printDisplay().success()).toBe(true);
    expect(dialogRef.close).not.toHaveBeenCalled();
    vi.advanceTimersByTime(5000);
    expect(dialogRef.close).toHaveBeenCalledOnce();
  });
});
