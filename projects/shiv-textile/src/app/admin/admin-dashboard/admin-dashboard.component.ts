import { Component, OnInit } from '@angular/core';
import { forkJoin, of } from 'rxjs';
import { catchError } from 'rxjs/operators';
declare var toastr: any;

import { AppService } from '../../utils/app.service';
import { ConstantData } from '../../utils/constant-data';
import { LoadDataService } from '../../utils/load-data.service';
import { LocalService } from '../../utils/local.service';

type DashboardRange = 'today' | 'week' | 'month';

@Component({
  selector: 'app-admin-dashboard',
  templateUrl: './admin-dashboard.component.html',
  styleUrls: ['./admin-dashboard.component.css']
})
export class AdminDashboardComponent implements OnInit {
  dataLoading: boolean = false;
  employeeDetail: any = {};
  selectedRange: DashboardRange = 'today';

  summary = {
    totalRevenue: 0,
    sellAmount: 0,
    directSellAmount: 0,
    sellCount: 0,
    directSellCount: 0,
    returnAmount: 0,
    returnCount: 0,
    duesAmount: 0,
    stockSkuCount: 0
  };

  recentSells: any[] = [];
  topCategories: any[] = [];
  maxCategoryQty: number = 1;
  displayedColumns: string[] = ['InvoiceNo', 'CustomerName', 'InvoiceDate', 'GrandTotal', 'StatusName', 'Action'];

  quickActions = [
    { label: 'New Sell', icon: 'point_of_sale', route: '/admin/merge-sellproduct', primary: true },
    { label: 'Direct Sell', icon: 'receipt_long', route: '/admin/direct-sell', primary: false },
    { label: 'Return / Exchange', icon: 'swap_horiz', route: '/admin/return-sell-product', primary: false },
    { label: 'Purchase', icon: 'add_shopping_cart', route: '/admin/purchase', primary: false },
    { label: 'Stock Detail', icon: 'inventory_2', route: '/admin/product-stock-list', primary: false },
    { label: 'Sell Day Book', icon: 'analytics', route: '/admin/sell-daybook', primary: false }
  ];

  constructor(
    private service: AppService,
    private localService: LocalService,
    private loadDataService: LoadDataService
  ) { }

  ngOnInit(): void {
    this.employeeDetail = this.localService.getEmployeeDetail() || {};
    this.loadDashboard();
  }

  onRangeChange(range: DashboardRange): void {
    this.selectedRange = range;
    this.loadDashboard();
  }

  private getDateRange(): { fromDate: string; toDate: string } {
    const now = new Date();
    const toDate = this.loadDataService.loadDateYMD(now) || '';
    const from = new Date(now);

    if (this.selectedRange === 'week') {
      from.setDate(now.getDate() - 6);
    } else if (this.selectedRange === 'month') {
      from.setDate(1);
    }

    return {
      fromDate: this.loadDataService.loadDateYMD(from) || '',
      toDate
    };
  }

  loadDashboard(): void {
    const { fromDate, toDate } = this.getDateRange();
    const shopId = this.employeeDetail?.ShopId ?? null;
    this.dataLoading = true;

    forkJoin({
      sells: this.service.getSellList({ FromDate: fromDate, ToDate: toDate, ShopId: shopId }).pipe(
        catchError(() => of(null))
      ),
      directSells: this.service.getDirectSellList({ FromDate: fromDate, ToDate: toDate, ShopId: shopId }).pipe(
        catchError(() => of(null))
      ),
      returns: this.service.getSellReturnList({ FromDate: fromDate, ToDate: toDate, EmployeeId: 0, ShopId: shopId || 0 }).pipe(
        catchError(() => of(null))
      ),
      categories: this.service.getCategoryQuantityReport({ FromDate: fromDate, ToDate: toDate, ShopId: shopId }).pipe(
        catchError(() => of(null))
      ),
      stock: this.service.getProductStockListForSearch(1, 1).pipe(
        catchError(() => of(null))
      )
    }).subscribe({
      next: (res: any) => {
        const sellList = res.sells?.Message === ConstantData.SuccessMessage ? (res.sells.SellList || []) : [];
        const directList = res.directSells?.Message === ConstantData.SuccessMessage ? (res.directSells.DirectSellList || []) : [];
        const returnList = res.returns?.Message === ConstantData.SuccessMessage ? (res.returns.SellReturnList || []) : [];
        const catList = res.categories?.Message === ConstantData.SuccessMessage ? (res.categories.TopCategories || []) : [];

        const sellAmount = sellList.reduce((acc: number, x: any) => acc + (Number(x.GrandTotal) || 0), 0);
        const directSellAmount = directList.reduce((acc: number, x: any) => acc + (Number(x.GrandTotal) || 0), 0);
        const returnAmount = returnList.reduce((acc: number, x: any) => acc + (Number(x.GrossAmount) || 0), 0);
        const duesAmount =
          sellList.reduce((acc: number, x: any) => acc + (Number(x.DuesAmount) || 0), 0) +
          directList.reduce((acc: number, x: any) => acc + (Number(x.DuesAmount) || 0), 0);

        this.summary = {
          totalRevenue: Math.round(sellAmount + directSellAmount),
          sellAmount: Math.round(sellAmount),
          directSellAmount: Math.round(directSellAmount),
          sellCount: sellList.length,
          directSellCount: directList.length,
          returnAmount: Math.round(returnAmount),
          returnCount: returnList.length,
          duesAmount: Math.round(duesAmount),
          stockSkuCount: Number(res.stock?.TotalRecords) || 0
        };

        this.recentSells = sellList.slice(0, 6).map((s: any) => ({
          ...s,
          StatusName: s.StatusName || (s.OldSellId == s.SellId ? 'Return' : s.NewSellId == s.SellId ? 'New' : 'Normal')
        }));

        this.topCategories = catList.filter((c: any) => Number(c.TotalQuantity) > 0);
        this.maxCategoryQty = this.topCategories.length > 0
          ? Math.max(...this.topCategories.map((c: any) => Number(c.TotalQuantity) || 0), 1)
          : 1;

        this.dataLoading = false;
      },
      error: () => {
        toastr.error('Unable to load dashboard summary.');
        this.dataLoading = false;
      }
    });
  }

  getCategoryPercent(qty: number): number {
    return Math.min(100, Math.round(((Number(qty) || 0) / this.maxCategoryQty) * 100));
  }

  printInvoice(row: any): void {
    if (row.OldSellId == row.SellId) {
      this.service.printSellInvoice(row.OldSellId);
    } else if (row.NewSellId == row.SellId) {
      this.service.printNewSellInvoice(row.SellId);
    } else {
      this.service.printSellInvoice(row.SellId);
    }
  }
}
