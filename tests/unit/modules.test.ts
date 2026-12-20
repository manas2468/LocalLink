import { describe, expect, it } from 'vitest';
import { MODULE_REGISTRY } from '@/lib/modules/registry';
import { getDefaultModuleConfig, resolveModuleConfig } from '@/lib/modules/defaults';
import { TenantModule } from '@/types';

describe('Universal Module Config Defaults & Resolution', () => {
  it('provides structured defaults for every module in MODULE_REGISTRY', () => {
    const ids = Object.keys(MODULE_REGISTRY);
    expect(ids.length).toBe(35);

    for (const id of ids) {
      const cfg = getDefaultModuleConfig(id, {
        name: 'Frost & Cone Creamery',
        city: 'Mumbai',
        address: 'Hill Road',
        phone: '+91 98765 11111',
      });
      expect(cfg).toBeTypeOf('object');
      expect(cfg).not.toBeNull();
    }
  });

  it('merges custom merchant overrides cleanly for staff_services and table_reservations', () => {
    const modules: TenantModule[] = [
      {
        id: 'tm-1',
        tenant_id: 't-1',
        module_id: 'staff_services',
        enabled: true,
        sort_order: 1,
        config: {
          badge_text: 'Senior Team',
          staff: [{ id: 's-99', name: 'Dr. Kavita Rao', role: 'Chief Dentist', exp: '12 yrs', rateInr: 900 }],
          slots: ['09:00 AM', '05:00 PM'],
        },
      },
    ];

    const resolvedStaff = resolveModuleConfig(modules, 'staff_services', { name: 'Smile Clinic' });
    expect(resolvedStaff.badge_text).toBe('Senior Team');
    expect(resolvedStaff.staff).toHaveLength(1);
    expect(resolvedStaff.staff[0].name).toBe('Dr. Kavita Rao');
    expect(resolvedStaff.staff[0].rateInr).toBe(900);
    expect(resolvedStaff.slots).toEqual(['09:00 AM', '05:00 PM']);

    const resolvedTables = resolveModuleConfig(modules, 'table_reservations', { name: 'Smile Clinic' });
    expect(resolvedTables.seating_zones).toEqual(['Indoor AC', 'Outdoor Patio', 'Window Booth']);
  });
});
