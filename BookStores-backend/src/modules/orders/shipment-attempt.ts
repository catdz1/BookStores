export type ShipmentAttemptResult = { trackingCode: string; trackingUrl: string | null }
export function isRealTrackingCode(code: string | null | undefined): code is string {
  return Boolean(code && code.trim() && !/^(LLM|AHA)\d/i.test(code))
}
export function describeShipmentError(error: unknown) {
  return (error instanceof Error ? error.message : 'Carrier shipment creation failed').slice(0, 1000)
}
export async function persistShipmentAttempt(input: {
  create: () => Promise<ShipmentAttemptResult | null>
  markCreated: (result: ShipmentAttemptResult) => Promise<boolean>
  markFailed: (message: string) => Promise<void>
}) {
  try {
    const result = await input.create()
    if (!result || !isRealTrackingCode(result.trackingCode)) throw new Error('Carrier did not return a real tracking code')
    return await input.markCreated(result) ? result.trackingCode : null
  } catch (error) {
    await input.markFailed(describeShipmentError(error))
    return null
  }
}