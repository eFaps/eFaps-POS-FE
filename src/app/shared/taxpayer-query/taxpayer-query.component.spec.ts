import { provideZonelessChangeDetection } from "@angular/core";
import { ComponentFixture, TestBed } from "@angular/core/testing";
import { MatDialog } from "@angular/material/dialog";
import { EnquiryService, RUC } from "@efaps/pos-library";
import { of } from "rxjs";
import { beforeEach, describe, expect, it, Mock, vi } from "vitest";

import { TaxpayerResultComponent } from "../taxpayer-result/taxpayer-result.component";
import { TaxpayerQueryComponent } from "./taxpayer-query.component";

const ruc = {
  number: "20123456789",
  name: "Empresa SAC",
  state: "ACTIVO",
  homeState: "HABIDO",
} as RUC;

const dialogRuc = {
  number: "20999999999",
  name: "Otra Empresa SAC",
  state: "ACTIVO",
  homeState: "HABIDO",
} as RUC;

describe("TaxpayerQueryComponent", () => {
  let component: TaxpayerQueryComponent;
  let fixture: ComponentFixture<TaxpayerQueryComponent>;
  let enquiryService: { getRUC: Mock };
  let dialog: { open: Mock };
  let emitted: RUC[];

  function setup() {
    enquiryService = { getRUC: vi.fn(() => of(ruc)) };
    dialog = { open: vi.fn(() => ({ afterClosed: () => of(dialogRuc) })) };
    TestBed.configureTestingModule({
      imports: [TaxpayerQueryComponent],
      providers: [
        provideZonelessChangeDetection(),
        { provide: EnquiryService, useValue: enquiryService },
        { provide: MatDialog, useValue: dialog },
      ],
    });
    fixture = TestBed.createComponent(TaxpayerQueryComponent);
    component = fixture.componentInstance;
    emitted = [];
    component.result.subscribe((value) => emitted.push(value));
    fixture.detectChanges();
  }

  function element(): HTMLElement {
    return fixture.nativeElement as HTMLElement;
  }

  function searchButton(): HTMLButtonElement {
    return element().querySelector("button[mat-raised-button]")!;
  }

  function input(): HTMLInputElement {
    return element().querySelector("input")!;
  }

  function enterTerm(value: string) {
    input().value = value;
    input().dispatchEvent(new Event("input"));
    fixture.detectChanges();
  }

  function toggleNameSearch() {
    element()
      .querySelector<HTMLButtonElement>("mat-slide-toggle button")!
      .click();
    fixture.detectChanges();
  }

  beforeEach(() => setup());

  it("should create", () => {
    expect(component).toBeTruthy();
  });

  describe("validation", () => {
    it("should require 11 digits by default", () => {
      expect(component.nameSearch).toBe(false);
      expect(searchButton().disabled).toBe(true);
      enterTerm("2012345678");
      expect(component.taxpayerForm.invalid).toBe(true);
      enterTerm("2012345678a");
      expect(component.taxpayerForm.invalid).toBe(true);
      enterTerm("20123456789");
      expect(component.taxpayerForm.valid).toBe(true);
      expect(searchButton().disabled).toBe(false);
    });

    it("should require at least 2 characters when searching by name", () => {
      toggleNameSearch();
      expect(component.nameSearch).toBe(true);
      enterTerm("E");
      expect(component.taxpayerForm.invalid).toBe(true);
      enterTerm("Em");
      expect(component.taxpayerForm.valid).toBe(true);
      expect(searchButton().disabled).toBe(false);
    });

    it("should apply the 11 digit validation to new input after switching back", () => {
      toggleNameSearch();
      toggleNameSearch();
      expect(component.nameSearch).toBe(false);
      enterTerm("Empresa");
      expect(component.taxpayerForm.invalid).toBe(true);
      expect(searchButton().disabled).toBe(true);
    });

    // setNameSearch() does not call updateValueAndValidity(): a name entered
    // in name mode stays "valid" after switching back to number mode.
    it.todo("should revalidate the current term when switching search mode");

    it("should update placeholder and toggle label", () => {
      expect(input().placeholder).toBe("R.U.C.");
      expect(element().textContent).toContain("Search by Taxpayer-ID");
      toggleNameSearch();
      expect(input().placeholder).toBe("Nombre");
      expect(element().textContent).toContain("Search by Name");
    });
  });

  describe("query", () => {
    it("should query by number and emit the taxpayer", () => {
      enterTerm("20123456789");
      searchButton().click();
      expect(enquiryService.getRUC).toHaveBeenCalledWith("20123456789");
      expect(dialog.open).not.toHaveBeenCalled();
      expect(emitted).toEqual([ruc]);
    });

    it("should open the result dialog when searching by name", () => {
      toggleNameSearch();
      enterTerm("Otra Empresa");
      searchButton().click();
      expect(enquiryService.getRUC).not.toHaveBeenCalled();
      expect(dialog.open).toHaveBeenCalledWith(TaxpayerResultComponent, {
        data: "Otra Empresa",
        maxHeight: "95vh",
      });
      expect(emitted).toEqual([dialogRuc]);
    });
  });
});
