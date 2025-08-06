declare module '@cashfreepayments/cashfree-js' {
  export interface CashfreeConfig {
    mode: 'sandbox' | 'production';
  }

  export interface CheckoutOptions {
    paymentSessionId: string;
    redirectTarget?: '_modal' | '_self' | '_blank';
  }

  export interface CheckoutResult {
    status: string;
    paymentSessionId: string;
    orderId: string;
    [key: string]: any;
  }

  export interface CashfreeInstance {
    checkout: (options: CheckoutOptions) => Promise<CheckoutResult>;
  }

  export function load(config: CashfreeConfig): Promise<CashfreeInstance>;
}
