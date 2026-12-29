declare module 'page-flip' {
  export class PageFlip {
    constructor(root: HTMLElement, settings: Record<string, number | string | boolean>);
    loadFromHTML(pages: HTMLElement[]): void;
    on(event: 'flip' | 'changeOrientation' | 'init', run: (e: { data: unknown }) => void): this;
    flipNext(): void;
    flipPrev(): void;
    flip(page: number): void;
    turnToPage(page: number): void;
    getCurrentPageIndex(): number;
    getOrientation(): 'portrait' | 'landscape';
    update(): void;
    destroy(): void;
  }
}
