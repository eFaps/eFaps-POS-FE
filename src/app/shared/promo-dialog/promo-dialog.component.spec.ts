import { provideZonelessChangeDetection } from "@angular/core";
import { ComponentFixture, TestBed } from "@angular/core/testing";
import { MAT_DIALOG_DATA, MatDialogRef } from "@angular/material/dialog";
import {
  PromoDetail,
  PromoInfo,
  Promotion,
  PromotionService,
} from "@efaps/pos-library";
import { of } from "rxjs";
import { describe, expect, it, Mock, vi } from "vitest";

import { PromoDialogComponent } from "./promo-dialog.component";

function promotion(oid: string): Promotion {
  return {
    oid,
    name: `Name ${oid}`,
    description: `Desc ${oid}`,
    label: oid,
  };
}

function detail(index: number, promotionOid: string): PromoDetail {
  return {
    index,
    netUnitDiscount: 1,
    netDiscount: 1,
    crossUnitDiscount: 1,
    crossDiscount: 1,
    promotionOid,
  };
}

const promoInfo: PromoInfo = {
  netTotalDiscount: 2,
  crossTotalDiscount: 2.36,
  details: [detail(0, "PA"), detail(1, "PB")],
  promotionOids: ["PD"],
};

describe("PromoDialogComponent", () => {
  let component: PromoDialogComponent;
  let fixture: ComponentFixture<PromoDialogComponent>;
  let promotionService: { getPromotion: Mock };

  async function setup(info: PromoInfo, selectedDetail?: number) {
    promotionService = {
      getPromotion: vi.fn((oid: string) => of(promotion(oid))),
    };
    TestBed.configureTestingModule({
      imports: [PromoDialogComponent],
      providers: [
        provideZonelessChangeDetection(),
        { provide: PromotionService, useValue: promotionService },
        { provide: MatDialogRef, useValue: { close: vi.fn() } },
        {
          provide: MAT_DIALOG_DATA,
          useValue: { promoInfo: info, selectedDetail },
        },
      ],
    });
    fixture = TestBed.createComponent(PromoDialogComponent);
    component = fixture.componentInstance;
    fixture.detectChanges();
    await fixture.whenStable();
  }

  function el(): HTMLElement {
    return fixture.nativeElement as HTMLElement;
  }

  function titles(): string[] {
    return Array.from(el().querySelectorAll("[matListItemTitle]")).map(
      (e) => e.textContent?.trim() ?? "",
    );
  }

  function lines(): string[] {
    return Array.from(el().querySelectorAll("[matListItemLine]")).map(
      (e) => e.textContent?.trim() ?? "",
    );
  }

  it("should create", async () => {
    await setup({ ...promoInfo, details: [], promotionOids: [] });
    expect(component).toBeTruthy();
    expect(el().querySelector("h1")?.textContent).toBe("Promociones");
    expect(titles()).toEqual([]);
  });

  describe("without selected detail", () => {
    it("should load document and detail promotions", async () => {
      await setup(promoInfo);
      expect(promotionService.getPromotion.mock.calls).toEqual([
        ["PD"],
        ["PA"],
        ["PB"],
      ]);
      expect(component.docPromotions()).toEqual([promotion("PD")]);
      expect(component.detailPromotions()).toEqual([
        promotion("PA"),
        promotion("PB"),
      ]);
    });

    it("should render both lists with headers", async () => {
      await setup(promoInfo);
      expect(el().textContent).toContain("Documento:");
      expect(el().textContent).toContain("Detalles:");
      expect(titles()).toEqual(["Name PD", "Name PA", "Name PB"]);
      expect(lines()).toEqual(["Desc PD", "Desc PA", "Desc PB"]);
    });

    it("should build the title from the detail promotions", async () => {
      await setup(promoInfo);
      expect(component.title).toBe("Name PA,Name PB");
    });

    it("should render only the details without document promotions", async () => {
      await setup({ ...promoInfo, promotionOids: [] });
      expect(el().textContent).not.toContain("Documento:");
      expect(el().textContent).not.toContain("Detalles:");
      expect(titles()).toEqual(["Name PA", "Name PB"]);
    });

    it("should render only the document promotions without details", async () => {
      await setup({ ...promoInfo, details: [] });
      expect(el().textContent).toContain("Documento:");
      expect(el().textContent).not.toContain("Detalles:");
      expect(titles()).toEqual(["Name PD"]);
      expect(component.title).toBe("");
    });
  });

  describe("with selected detail", () => {
    it("should load only the promotion of the selected detail", async () => {
      await setup(promoInfo, 1);
      expect(promotionService.getPromotion).toHaveBeenCalledExactlyOnceWith(
        "PB",
      );
      expect(component.docPromotions()).toEqual([]);
      expect(component.detailPromotions()).toEqual([promotion("PB")]);
      expect(component.title).toBe("Name PB");
      expect(el().textContent).not.toContain("Documento:");
      expect(titles()).toEqual(["Name PB"]);
    });

    it("should handle the first detail (index 0)", async () => {
      await setup(promoInfo, 0);
      expect(promotionService.getPromotion).toHaveBeenCalledExactlyOnceWith(
        "PA",
      );
      expect(titles()).toEqual(["Name PA"]);
    });

    it("should load all promotions if the selected detail does not exist", async () => {
      await setup(promoInfo, 5);
      expect(promotionService.getPromotion).toHaveBeenCalledTimes(3);
      expect(titles()).toEqual(["Name PD", "Name PA", "Name PB"]);
    });
  });
});
