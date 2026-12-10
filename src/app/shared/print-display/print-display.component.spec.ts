import { provideZonelessChangeDetection } from "@angular/core";
import { ComponentFixture, TestBed } from "@angular/core/testing";
import { PrintResponse, PrintService } from "@efaps/pos-library";
import { Observable, of } from "rxjs";
import { afterEach, describe, expect, it, Mock, vi } from "vitest";

import { PrintDisplayComponent } from "./print-display.component";

function response(key: string, type: "PREVIEW" | "PHYSICAL"): PrintResponse {
  return { key, printer: { oid: `PRN-${key}`, name: key, type } };
}

const previews: Record<string, Blob> = {
  K1: new Blob(["one"], { type: "image/png" }),
  K2: new Blob(["two"], { type: "image/png" }),
};

describe("PrintDisplayComponent", () => {
  let component: PrintDisplayComponent;
  let fixture: ComponentFixture<PrintDisplayComponent>;
  let printService: { getPreview: Mock };
  let dialogRef: { close: Mock };

  function setup(printObservable?: Observable<PrintResponse[] | null>) {
    printService = {
      getPreview: vi.fn((key: string) => of(previews[key])),
    };
    dialogRef = { close: vi.fn() };
    TestBed.configureTestingModule({
      imports: [PrintDisplayComponent],
      providers: [
        provideZonelessChangeDetection(),
        { provide: PrintService, useValue: printService },
      ],
    });
    fixture = TestBed.createComponent(PrintDisplayComponent);
    component = fixture.componentInstance;
    fixture.componentRef.setInput("dialogRef", dialogRef);
    fixture.componentRef.setInput("printObservable", printObservable);
    fixture.detectChanges();
  }

  function el(): HTMLElement {
    return fixture.nativeElement as HTMLElement;
  }

  function imageSources(): (string | null)[] {
    return Array.from(el().querySelectorAll("img")).map((img) =>
      img.getAttribute("src"),
    );
  }

  afterEach(() => {
    vi.useRealTimers();
  });

  it("should create", () => {
    setup();
    expect(component).toBeTruthy();
  });

  it("should show a spinner while nothing is loaded", () => {
    setup();
    expect(component.loaded()).toBe(false);
    expect(el().querySelector("mat-spinner")).not.toBeNull();
  });

  it("should show the empty message for an empty response", () => {
    setup(of([]));
    expect(component.loaded()).toBe(true);
    expect(component.showEmptyMsg()).toBe(true);
    expect(el().querySelector("mat-spinner")).toBeNull();
    expect(el().querySelector("h2")?.textContent).toBe("No se imprimió nada");
  });

  it("should show the empty message for a null response", () => {
    setup(of(null));
    expect(component.showEmptyMsg()).toBe(true);
    expect(el().textContent).toContain("No se imprimió nada");
  });

  it("should render a preview", async () => {
    setup(of([response("K1", "PREVIEW")]));
    expect(printService.getPreview).toHaveBeenCalledWith("K1");

    await vi.waitFor(() => expect(component.loaded()).toBe(true));
    fixture.detectChanges();
    await fixture.whenStable();

    expect(component.previewUrls()).toEqual(["data:image/png;base64,b25l"]);
    expect(imageSources()).toEqual(["data:image/png;base64,b25l"]);
    expect(el().querySelector("mat-spinner")).toBeNull();
    expect(component.success()).toBe(false);
  });

  it("should render more than one preview", async () => {
    setup(of([response("K1", "PREVIEW"), response("K2", "PREVIEW")]));
    expect(printService.getPreview).toHaveBeenCalledTimes(2);

    await vi.waitFor(() => expect(component.previewUrls()).toHaveLength(2));
    fixture.detectChanges();
    await fixture.whenStable();

    expect([...imageSources()].sort()).toEqual([
      "data:image/png;base64,b25l",
      "data:image/png;base64,dHdv",
    ]);
  });

  it("should set success for a physical printer and close the dialog after 5s", () => {
    vi.useFakeTimers();
    setup(of([response("K1", "PHYSICAL")]));

    expect(printService.getPreview).not.toHaveBeenCalled();
    expect(component.loaded()).toBe(true);
    expect(component.success()).toBe(true);
    expect(component.showEmptyMsg()).toBe(false);
    expect(el().querySelector("mat-spinner")).toBeNull();

    vi.advanceTimersByTime(4999);
    expect(dialogRef.close).not.toHaveBeenCalled();
    vi.advanceTimersByTime(1);
    expect(dialogRef.close).toHaveBeenCalledOnce();
  });

  it("should not fail on success without a dialogRef", () => {
    vi.useFakeTimers();
    setup(of([response("K1", "PHYSICAL")]));
    fixture.componentRef.setInput("dialogRef", undefined);
    expect(() => vi.advanceTimersByTime(5000)).not.toThrow();
    expect(dialogRef.close).not.toHaveBeenCalled();
  });

  it.todo('should render "LISTO" after a successful physical print');
});
