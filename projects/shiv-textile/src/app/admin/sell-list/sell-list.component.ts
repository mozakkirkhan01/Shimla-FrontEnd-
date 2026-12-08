import { Component, OnInit } from '@angular/core';
import { Router } from '@angular/router';
declare var toastr: any;
declare var $: any;

import { AppService } from "../../utils/app.service";
import { ConstantData } from "../../utils/constant-data";
import { LocalService } from "../../utils/local.service";
import { LoadDataService } from '../../utils/load-data.service';
@Component({
  selector: 'app-sell-list',
  templateUrl: './sell-list.component.html',
  styleUrls: ['./sell-list.component.css']
})
export class SellListComponent implements OnInit {
  employeeDetail: any;
  sell: any = {};
  AllSellList: any[] = [];
  SellList: any[] = [];
  dataLoading: boolean = false;
  Search: string;
  reverse: boolean = true;
  sortKey: string = 'InvoiceDate';
  p: number = 1;
  pageSize = ConstantData.PageSizes;
  itemPerPage: number = this.pageSize[0];


  constructor(
    private service: AppService,
    private localService: LocalService,
    private loadDataService: LoadDataService,
    private router: Router
  ) { }

  ngOnInit(): void {
    this.sell.FromDate = this.loadDataService.loadDateYMD(new Date());
    this.sell.ToDate = this.loadDataService.loadDateYMD(new Date());
    this.sell.Status = '';
    this.employeeDetail = this.localService.getEmployeeDetail();
    this.sell.ShopId = this.employeeDetail.ShopId;
    this.getSellList();
  }

  onTableDataChange(p: any) {
    this.p = p;
  }

  sort(key: any) {
    this.sortKey = key;
    this.reverse = !this.reverse;
  }

  editSell(Sell: any) {
    this.router.navigate(['/admin/sell'], { queryParams: { id: Sell.SellId, redUrl: '/admin/sell-list' } });
  }

  Sell: any = {};
  SellChargeList: any[] = [];
  SellProductList: any[] = [];
  getSellDetail(SellModel: any) {
    this.dataLoading = true;
    this.service.getSellDetail(SellModel).subscribe(r1 => {
      let response = r1 as any;
      if (response.Message == ConstantData.SuccessMessage) {
        this.Sell = response.Sell;
        this.SellChargeList = response.SellChargeList;
        this.SellProductList = response.SellProductList;
        $('#modal_popUp').modal('show');
      } else {
        toastr.error(response.Message);
      }
      this.dataLoading = false;
    }, (err => {
      toastr.error("Error Occured while fetching data.");
      this.dataLoading = false;
    }));
  }

  SellTotal: any = {};
  getSellList() {
    var obj = {
      FromDate: this.loadDataService.loadDateYMD(this.sell.FromDate),
      ToDate: this.loadDataService.loadDateYMD(this.sell.ToDate),
      ShopId: this.sell.ShopId
    }

    this.dataLoading = true;
    this.service.getSellList(obj).subscribe(r1 => {
      let response = r1 as any;
      if (response.Message == ConstantData.SuccessMessage) {
        this.AllSellList = (response.SellList || []).map((e1: any) => ({
          ...e1,
          NetPayableAmount: e1.NetPayableAmount ?? (e1.GrandTotal || 0),
          StatusName: e1.StatusName || (e1.OldSellId == e1.SellId ? 'Return' : e1.NewSellId == e1.SellId ? 'New' : 'Normal')
        }));
        this.applyStatusFilter();
      } else {
        toastr.error(response.Message);
      }
      this.dataLoading = false;
    }, (err => {
      toastr.error("Error Occured while fetching data.");
      this.dataLoading = false;
    }));
  }

  applyStatusFilter() {
    const status = (this.sell.Status || '').trim();
    this.SellList = status
      ? this.AllSellList.filter((e1: any) => e1.StatusName === status)
      : [...this.AllSellList];
    this.p = 1;
    this.calculateSellTotal();
  }

  calculateSellTotal() {
    this.SellTotal = {
      DiscountAmount: 0,
      TotalProductAmount: 0,
      TotalCharges: 0,
      TaxableAmount: 0,
      CGSTAmount: 0,
      SGSTAmount: 0,
      IGSTAmount: 0,
      NetAmount: 0,
      RoundOff: 0,
      GrandTotal: 0,
      NetPayableAmount: 0,
      DuesAmount: 0
    };

    this.SellList.forEach((e1: any) => {
      this.SellTotal.TotalCharges += e1.TotalCharges || 0;
      this.SellTotal.TaxableAmount += e1.TaxableAmount || 0;
      this.SellTotal.CGSTAmount += e1.CGSTAmount || 0;
      this.SellTotal.SGSTAmount += e1.SGSTAmount || 0;
      this.SellTotal.IGSTAmount += e1.IGSTAmount || 0;
      this.SellTotal.NetAmount += e1.NetAmount || 0;
      this.SellTotal.RoundOff += e1.RoundOff || 0;
      this.SellTotal.GrandTotal += e1.GrandTotal || 0;
      this.SellTotal.NetPayableAmount += e1.NetPayableAmount ?? (e1.GrandTotal || 0);
      this.SellTotal.DuesAmount += e1.DuesAmount || 0;
    });
    this.SellTotal.NetPayableAmount = Number(this.SellTotal.NetPayableAmount.toFixed(2));
  }

  deleteSell(obj: any) {
    if (confirm("Are you sure want to delete this record") == true) {
      this.dataLoading = true;
      this.service.deleteSell(obj).subscribe(r1 => {
        let response = r1 as any;
        if (response.Message == ConstantData.SuccessMessage) {
          toastr.success("One record deleted successfully.");
          this.getSellList();
        } else {
          toastr.error(response.Message);
        }
        this.dataLoading = false;
      }, (err => {
        toastr.error("Error Occured while fetching data.");
        this.dataLoading = false;
      }));
    }
  }


  printInvoice(obj: any) {

    if (obj.OldSellId == obj.SellId) {
      this.service.printSellInvoice(obj.OldSellId);
    }
    else if (obj.NewSellId == obj.SellId) {
      this.service.printNewSellInvoice(obj.SellId);
    }
    else {
      this.service.printSellInvoice(obj.SellId);
    }
  }

}


