import { RouteMetadata } from '@/components/logic/RouteMetadata';
import { Maintenance } from '@/components/errors/Maintenance';

export const MaintenancePage = () => {
  return (
    <>
      <RouteMetadata />
      <Maintenance />
    </>
  );
};
