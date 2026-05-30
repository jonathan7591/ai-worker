export const demoEmployerId = "employer-demo";
export const seedEmployerId = "user-employer-001";

export function canReadDemoOrder(employerId: string): boolean {
  return employerId === demoEmployerId || employerId === seedEmployerId;
}
