import { provideZonelessChangeDetection } from "@angular/core";
import { ComponentFixture, TestBed } from "@angular/core/testing";
import { MatDialogRef } from "@angular/material/dialog";
import { DateTime } from "luxon";
import { beforeEach, describe, expect, it, Mock, vi } from "vitest";

import { SalesReportDialogComponent } from "./sales-report-dialog.component";

describe("SalesReportDialogComponent", () => {
  let component: SalesReportDialogComponent;
  let fixture: ComponentFixture<SalesReportDialogComponent>;
  let dialogRef: { close: Mock };

  beforeEach(async () => {
    dialogRef = { close: vi.fn() };
    await TestBed.configureTestingModule({
      imports: [SalesReportDialogComponent],
      providers: [
        provideZonelessChangeDetection(),
        { provide: MatDialogRef, useValue: dialogRef },
      ],
    }).compileComponents();

    fixture = TestBed.createComponent(SalesReportDialogComponent);
    component = fixture.componentInstance;
    fixture.detectChanges();
  });

  it("should create", () => {
    expect(component).toBeTruthy();
  });

  it("should default the date to today", () => {
    const date = component.reportForm.value.date as DateTime;
    expect(date.hasSame(DateTime.now(), "day")).toBe(true);
    expect(component.reportForm.valid).toBe(true);
  });

  it("should require a date", () => {
    component.reportForm.setValue({ date: null });
    expect(component.reportForm.valid).toBe(false);
    expect(component.reportForm.get("date")!.hasError("required")).toBe(true);
  });

  it("should close the dialog with the form value on Ok", () => {
    const date = DateTime.fromISO("2026-12-01");
    component.reportForm.setValue({ date });
    fixture.detectChanges();

    const button: HTMLButtonElement = fixture.nativeElement.querySelector(
      "[mat-dialog-actions] button",
    );
    expect(button.textContent).toContain("Ok");
    button.click();

    expect(dialogRef.close).toHaveBeenCalledWith({ date });
  });
});
