/**
 * Bank identification numbers, limited to banks found both in the list published by the State Bank
 * of Vietnam and in a current VietQR bank list. Digital-only brands are left out for that reason.
 */
export const BANKS = [
  ['970425', 'ABBANK'],
  ['970416', 'ACB'],
  ['970405', 'Agribank'],
  ['970409', 'Bac A Bank'],
  ['970438', 'BaoViet Bank'],
  ['970418', 'BIDV'],
  ['970454', 'BVBank'],
  ['970446', 'Co-opBank'],
  ['970431', 'Eximbank'],
  ['970437', 'HDBank'],
  ['970452', 'KienlongBank'],
  ['970449', 'LPBank'],
  ['970422', 'MB Bank'],
  ['970414', 'MBV'],
  ['970426', 'MSB'],
  ['970428', 'Nam A Bank'],
  ['970419', 'NCB'],
  ['970448', 'OCB'],
  ['970430', 'PGBank'],
  ['970412', 'PVcomBank'],
  ['970403', 'Sacombank'],
  ['970400', 'Saigonbank'],
  ['970429', 'SCB'],
  ['970440', 'SeABank'],
  ['970443', 'SHB'],
  ['970424', 'Shinhan Bank'],
  ['970407', 'Techcombank'],
  ['970423', 'TPBank'],
  ['970441', 'VIB'],
  ['970427', 'VietABank'],
  ['970433', 'VietBank'],
  ['970436', 'Vietcombank'],
  ['970415', 'VietinBank'],
  ['970406', 'Vikki Bank'],
  ['970432', 'VPBank'],
] as const

const names = new Map<string, string>(BANKS)

export function bankName(bin: string): string | undefined {
  return names.get(bin)
}
