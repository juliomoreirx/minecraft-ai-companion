// A future adapter returns unconfirmed observations only. No image route is enabled.
export interface InventoryReader {
  inspect(
    image: Uint8Array,
  ): Promise<
    ReadonlyArray<{
      key: string | null;
      quantity: number | null;
      confidence: number;
    }>
  >;
}
