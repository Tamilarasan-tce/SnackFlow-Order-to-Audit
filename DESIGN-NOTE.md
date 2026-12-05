# SnackFlow -- Design Note

**Order-to-Audit System for a Small Food Manufacturer**\
**Prepared for:** Centre for Digital Infrastructure, NIT
Tiruchirappalli\
**Purpose:** Prototype design note for the internship benchmark

## 1. Data Model

The application should store business records separately and connect
every stock movement to the transaction that caused it. The following is
a logical model; adjust entity and field names to match the actual
implementation.

  -----------------------------------------------------------------------
  Entity                  Important fields        Relationship / purpose
  ----------------------- ----------------------- -----------------------
  User                    user_id, name, role     Roles include salesman,
                                                  admin and production;
                                                  optionally
                                                  accountant/auditor and
                                                  owner

  Customer                customer_id, name,      A customer can place
                          GSTIN, state, address   many orders and receive
                                                  many invoices

  Product                 product_id, name,       Finished product master
                          pack_size,              
                          selling_price, HSN, GST 
                          rate                    

  RawMaterial             material_id, name,      Flour, oil, spice mix
                          base_unit,              and packaging items
                          reorder_level           

  BOM                     bom_id, product_id,     Defines standard input
                          expected_yield          quantities for a
                                                  product batch

  BOMLine                 bom_id, material_id,    One BOM contains
                          quantity, unit          multiple material lines

  Purchase                purchase_id, supplier,  Records material
                          date, status            receipts and purchase
                                                  rates

  PurchaseLine            purchase_id,            Material-level purchase
                          material_id, quantity,  details
                          unit_rate               

  ProductionRun           run_id, product_id,     Records a manufacturing
                          date, expected_output,  batch
                          actual_good_output,     
                          status                  

  ProductionIssue         run_id, material_id,    Records planned and
                          planned_qty,            actual material
                          actual_qty, unit        consumption

  StockMovement           movement_id, item_id,   Append-only stock
                          quantity_delta, unit,   ledger; positive
                          source_type, source_id, quantities add stock
                          timestamp, user_id      and negative quantities
                                                  reduce stock

  SalesOrder              order_id, customer_id,  Submitted, approved,
                          salesman_id, status,    rejected, invoiced or
                          date                    dispatched

  SalesOrderLine          order_id, product_id,   Products and quantities
                          quantity, unit_price    requested

  Invoice                 invoice_id, order_id,   Tax invoice linked to
                          invoice_number,         an approved order
                          taxable_value, CGST,    
                          SGST, IGST, total,      
                          status                  

  Dispatch                dispatch_id,            Dispatch reduces
                          invoice_id, date,       finished-goods stock
                          status                  

  Payment                 payment_id,             Collection against an
                          customer_id,            invoice
                          invoice_id, amount,     
                          date, reference         

  Expense                 expense_id, run_id,     Labour, gas and power
                          category, amount        allocated to a
                                                  production run
  -----------------------------------------------------------------------

**Stock balance rule:** derive a stock balance by summing the opening
balance and all posted stock movements for the item. Do not let users
silently overwrite a stock quantity. Each movement should retain its
source document reference.

## 2. BOM, Production and Stock Calculations

For each production run:

1.  Load the active BOM for the selected finished product.
2.  Calculate planned material requirement from the batch size.
3.  Record actual material issued, actual good output and
    damaged/scrapped quantities.
4.  Validate that available raw and packaging stock covers the issue.
5.  On posting the run, create negative stock movements for material
    issued and a positive finished-goods movement for good packets
    produced.
6.  Calculate consumption and yield variances and flag values beyond the
    configured tolerance.

**Consumption variance (%)**

\[ `\frac{\text{Actual consumption}-\text{Planned consumption}}`{=tex}
{`\text{Planned consumption}`{=tex}}`\times100`{=tex} \]

Positive means excess consumption; negative means lower consumption.

**Yield variance (%)**

\[ `\frac{\text{Actual good output}-\text{Expected output}}`{=tex}
{`\text{Expected output}`{=tex}}`\times100`{=tex} \]

A negative result indicates output below the BOM expectation.

### Benchmark production results

-   Expected output: 200 packets.
-   Actual good output: 188 packets.
-   Yield variance: (188 − 200) / 200 × 100 = **−6%**; flag this because
    it exceeds a 3% tolerance.
-   Planned oil: 10 L; actual oil: 10.5 L.
-   Oil consumption variance: (10.5 − 10) / 10 × 100 = **+5%**; flag
    this.
-   Flour closing: 100 + 60 − 40 = **120 kg**.
-   Oil closing: 30 − 10.5 = **19.5 L**.
-   Spice mix closing: 5 − 1.2 = **3.8 kg**.
-   Pouches closing: 500 − 188 good pouches − 6 damaged pouches =
    **306**.
-   Cartons closing: 30 − 9 = **21**.
-   Finished goods after run: 50 + 188 = **238 packets**.

The benchmark's pouch balance treats 188 pouches as used for good
packets and 6 as damaged. The remaining pouches are 306.

## 3. Sales, GST and Receivables

The salesman submits an order for a customer. Admin verifies product,
price and available finished-goods stock before approval. An approved
order can be invoiced. Dispatch creates the finished-goods stock
reduction and should not exceed available stock.

For the Tamil Nadu Retailer A transaction:

-   Taxable value = 150 × ₹50 = ₹7,500.
-   CGST = ₹7,500 × 2.5% = ₹187.50.
-   SGST = ₹7,500 × 2.5% = ₹187.50.
-   Invoice total = ₹7,875.
-   Outstanding after ₹4,000 payment = ₹7,875 − ₹4,000 = **₹3,875**.

For Distributor B in Karnataka, the requested quantity is 120 packets
while only 88 packets remain after Retailer A dispatch. The system
should flag **32 packets short** and prevent dispatch beyond available
stock. The problem statement specifies IGST if an interstate invoice is
raised.

## 4. Costing and Inventory Valuation

**Chosen illustrative method: weighted-average material cost.** After
the flour purchase, the weighted-average flour rate is:

\[ `\frac{(100\times₹42)+(60\times₹45)}{100+60}`{=tex}
=`\frac{₹6,900}{160}`{=tex} =₹43.125/`\text{kg}`{=tex} \]

Using benchmark rates for other materials:

  Material consumed                             Calculation            Cost
  -------------------- ------------------------------------ ---------------
  Flour                                     40 kg × ₹43.125       ₹1,725.00
  Oil                                         10.5 L × ₹140       ₹1,470.00
  Spice mix                                   1.2 kg × ₹200         ₹240.00
  Pouches                194 × ₹2.50 (188 good + 6 damaged)         ₹485.00
  Cartons                                           9 × ₹15         ₹135.00
  **Material total**                                          **₹4,055.00**
  Labour                                  Given for the run       ₹1,200.00
  Gas/power                               Given for the run         ₹600.00
  **Total run cost**                                          **₹5,855.00**

Cost per good packet:

\[ `\frac{₹5,855}{188}`{=tex} `\approx `{=tex}`\mathbf{₹31.14}`{=tex} \]

At a pre-tax selling price of ₹50, the indicative contribution before
any other unlisted costs is approximately ₹18.86 per packet. This
costing allocates all listed run material and overhead costs to the 188
good packets, including the cost of damaged pouches. No separate labour
or overhead allocation across multiple runs is assumed.

## 5. Traceability, Controls and Assumptions

-   Stock changes should be represented by ledger entries tied to
    purchases, production runs, dispatches or adjustments.
-   Posted invoices should not be silently deleted; corrections should
    use cancellation/credit-note handling where implemented.
-   Record who created or changed important transactions and when.
-   Use decimal-safe or integer-paisa arithmetic for money; avoid binary
    floating-point for financial totals.
-   Convert compatible units explicitly (for example kg to g); do not
    combine incompatible units.
-   Validate stock before posting material issues and dispatches.
-   The benchmark is a prototype exercise. GST calculations shown here
    follow the supplied 5% example and are not a substitute for
    professional tax compliance validation.
-   Any feature not implemented in the submitted application must be
    identified as a known gap in the README.
