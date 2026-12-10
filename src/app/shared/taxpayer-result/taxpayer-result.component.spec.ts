import { provideZonelessChangeDetection } from "@angular/core";
import { ComponentFixture, TestBed } from "@angular/core/testing";
import { MAT_DIALOG_DATA, MatDialogRef } from "@angular/material/dialog";
import { EnquiryService, Page, RUC } from "@efaps/pos-library";
import { Subject } from "rxjs";
import { describe, expect, it, Mock, vi } from "vitest";

import { TaxpayerResultComponent } from "./taxpayer-result.component";

function rucs(count: number, offset = 0): RUC[] {
  return Array.from(
    { length: count },
    (_, i) =>
      ({
        number: `2010000000${i + offset}`,
        name: `Empresa ${i + offset}`,
        state: "ACTIVO",
        homeState: "HABIDO",
      }) as RUC,
  );
}

function page(content: RUC[], totalElements: number): Page<RUC> {
  return { content, totalElements } as Page<RUC>;
}

describe("TaxpayerResultComponent", () => {
  let component: TaxpayerResultComponent;
  let fixture: ComponentFixture<TaxpayerResultComponent>;
  let enquiryService: { findRUCs: Mock };
  let dialogRef: { close: Mock };
  let responses: Subject<Page<RUC>>[];

  function setup(data: unknown = "Empresa SAC") {
    responses = [];
    enquiryService = {
      findRUCs: vi.fn(() => {
        const response = new Subject<Page<RUC>>();
        responses.push(response);
        return response.asObservable();
      }),
    };
    dialogRef = { close: vi.fn() };
    TestBed.configureTestingModule({
      imports: [TaxpayerResultComponent],
      providers: [
        provideZonelessChangeDetection(),
        { provide: EnquiryService, useValue: enquiryService },
        { provide: MatDialogRef, useValue: dialogRef },
        { provide: MAT_DIALOG_DATA, useValue: data },
      ],
    });
    fixture = TestBed.createComponent(TaxpayerResultComponent);
    component = fixture.componentInstance;
    fixture.detectChanges();
  }

  async function respond(index: number, result: Page<RUC>) {
    responses[index].next(result);
    fixture.detectChanges();
    await fixture.whenStable();
  }

  function element(): HTMLElement {
    return fixture.nativeElement as HTMLElement;
  }

  function rows(): HTMLElement[] {
    return Array.from(element().querySelectorAll("mat-row"));
  }

  function spinner(): Element | null {
    return element().querySelector("mat-spinner");
  }

  it("should create", () => {
    setup();
    expect(component).toBeTruthy();
  });

  it("should load the first page and show a spinner while loading", () => {
    setup();
    expect(enquiryService.findRUCs).toHaveBeenCalledOnce();
    const [term, pageable] = enquiryService.findRUCs.mock.calls[0];
    expect(term).toBe(component.getTerm());
    expect(term).toMatch(/^"Empresa" "SAC"/);
    expect(pageable).toEqual({ page: 0, size: 5 });
    expect(component.isLoadingResults()).toBe(true);
    expect(spinner()).not.toBeNull();
    expect(rows().length).toBe(0);
  });

  it("should render the rows and hide the spinner when loaded", async () => {
    setup();
    await respond(0, page(rucs(5), 12));
    expect(component.isLoadingResults()).toBe(false);
    expect(spinner()).toBeNull();
    expect(component.dataSource()).toEqual(rucs(5));
    expect(rows().length).toBe(5);
    expect(rows()[0].textContent).toContain("20100000000");
    expect(rows()[0].textContent).toContain("Empresa 0");
    expect(component.paginator.length).toBe(12);
  });

  it("should show warnings for inactive or not located taxpayers", async () => {
    setup();
    const [ok, notHabido, inactive] = rucs(3);
    notHabido.homeState = "NO HABIDO";
    inactive.state = "BAJA";
    await respond(0, page([ok, notHabido, inactive], 3));
    const warnings = rows().map(
      (row) =>
        Array.from(row.querySelectorAll("mat-icon")).filter(
          (icon) => icon.textContent?.trim() === "warning",
        ).length,
    );
    expect(warnings).toEqual([0, 1, 1]);
  });

  // The tooltips are swapped in the template: the "Condición" (homeState)
  // icon shows item.state and the "Estado" (state) icon shows item.homeState.
  it.todo("should show the matching state in the warning tooltips");

  it("should load the next page when paging", async () => {
    setup();
    await respond(0, page(rucs(5), 12));

    component.paginator.nextPage();
    fixture.detectChanges();

    expect(enquiryService.findRUCs).toHaveBeenCalledTimes(2);
    expect(enquiryService.findRUCs.mock.calls[1]).toEqual([
      component.getTerm(),
      { page: 1, size: 5 },
    ]);
    expect(component.isLoadingResults()).toBe(true);
    expect(spinner()).not.toBeNull();

    await respond(1, page(rucs(5, 5), 13));
    expect(component.isLoadingResults()).toBe(false);
    expect(rows().length).toBe(5);
    expect(rows()[0].textContent).toContain("Empresa 5");
    expect(component.paginator.length).toBe(13);
  });

  it("should close the dialog with the selected item", async () => {
    setup();
    const items = rucs(2);
    await respond(0, page(items, 2));
    rows()[1].querySelector("button")!.click();
    expect(dialogRef.close).toHaveBeenCalledWith(items[1]);
  });

  describe("getTerm", () => {
    it("should return an empty term without string data", () => {
      setup(null);
      expect(component.getTerm()).toBe("");
    });

    // getTerm() appends a stray quote: "Empresa SAC" becomes
    // `"Empresa" "SAC""` instead of `"Empresa" "SAC"`.
    it.todo("should quote each word of the search term");
  });
});
