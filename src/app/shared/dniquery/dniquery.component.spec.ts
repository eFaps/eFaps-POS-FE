import { provideZonelessChangeDetection } from "@angular/core";
import { ComponentFixture, TestBed } from "@angular/core/testing";
import { MatSnackBar } from "@angular/material/snack-bar";
import { DNI, EnquiryService } from "@efaps/pos-library";
import { of } from "rxjs";
import { beforeEach, describe, expect, it, Mock, vi } from "vitest";

import { DNIQueryComponent } from "./dniquery.component";

const dni = {
  number: "12345678",
  fullName: "Juan Perez",
} as DNI;

describe("DNIQueryComponent", () => {
  let component: DNIQueryComponent;
  let fixture: ComponentFixture<DNIQueryComponent>;
  let enquiryService: { getDNI: Mock };
  let snackBar: { open: Mock };
  let emitted: DNI[];

  function setup(result: DNI | null = dni) {
    enquiryService = { getDNI: vi.fn(() => of(result)) };
    snackBar = { open: vi.fn() };
    TestBed.configureTestingModule({
      imports: [DNIQueryComponent],
      providers: [
        provideZonelessChangeDetection(),
        { provide: EnquiryService, useValue: enquiryService },
        { provide: MatSnackBar, useValue: snackBar },
      ],
    });
    fixture = TestBed.createComponent(DNIQueryComponent);
    component = fixture.componentInstance;
    emitted = [];
    component.result.subscribe((value) => emitted.push(value));
    fixture.detectChanges();
  }

  function searchButton(): HTMLButtonElement {
    return (fixture.nativeElement as HTMLElement).querySelector("button")!;
  }

  function enterNumber(value: string) {
    const input = (fixture.nativeElement as HTMLElement).querySelector(
      "input",
    )!;
    input.value = value;
    input.dispatchEvent(new Event("input"));
    fixture.detectChanges();
  }

  describe("form", () => {
    beforeEach(() => setup());

    it("should create", () => {
      expect(component).toBeTruthy();
    });

    it("should be invalid and disable search while empty", () => {
      expect(component.dniForm.invalid).toBe(true);
      expect(searchButton().disabled).toBe(true);
    });

    it("should reject numbers that are not 8 digits", () => {
      enterNumber("1234567");
      expect(component.dniForm.invalid).toBe(true);
      enterNumber("1234567a");
      expect(component.dniForm.invalid).toBe(true);
      expect(searchButton().disabled).toBe(true);
    });

    it("should accept 8 digits and enable search", () => {
      enterNumber("12345678");
      expect(component.dniForm.valid).toBe(true);
      expect(searchButton().disabled).toBe(false);
    });
  });

  describe("query", () => {
    it("should emit the result on success", () => {
      setup();
      enterNumber("12345678");
      searchButton().click();
      expect(enquiryService.getDNI).toHaveBeenCalledWith("12345678");
      expect(emitted).toEqual([dni]);
      expect(snackBar.open).not.toHaveBeenCalled();
    });

    it("should show a snackbar if there is no result", () => {
      setup(null);
      enterNumber("87654321");
      searchButton().click();
      expect(enquiryService.getDNI).toHaveBeenCalledWith("87654321");
      expect(emitted).toEqual([]);
      expect(snackBar.open).toHaveBeenCalledWith("no hay resultados");
    });
  });
});
