import { getVapidConfig, jsonResponse } from './push-shared.mts';

export default async function handler(): Promise<Response> {
  const { configured, publicKey } = getVapidConfig();
  return jsonResponse({
    configured,
    publicKey: configured ? publicKey : null,
    inactivityHours: 22,
    frequency: 'once_per_day',
  });
}
