import { useSearchParams } from 'react-router';
import { Camera, Package, ShieldCheck, UserRound } from 'lucide-react';
import { useAuth } from '@/app/auth-provider';
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs';
import { ProfileTab } from '@/features/account/profile-tab';
import { CustomerOrdersTab } from '@/features/account/customer-orders-tab';
import { TryOnHistoryTab } from '@/features/account/try-on-history-tab';
import { PrivacyTab } from '@/features/account/privacy-tab';

const tabs = [
  { value: 'profile', label: 'Profile', icon: UserRound },
  { value: 'orders', label: 'Orders', icon: Package },
  { value: 'tryon', label: 'Try-on history', icon: Camera },
  { value: 'privacy', label: 'Privacy', icon: ShieldCheck },
];

export function AccountPage() {
  const { user } = useAuth();
  const [params, setParams] = useSearchParams();
  const tab = params.get('tab') ?? 'profile';

  return (
    <div className="container-page py-10">
      <div className="flex flex-col gap-2 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <p className="text-[11px] font-medium uppercase tracking-[0.16em] text-zinc-500">My account</p>
          <h1 className="mt-1 text-2xl font-semibold tracking-tight text-zinc-900 sm:text-3xl">
            {user?.fullName ?? 'Account'}
          </h1>
          <p className="mt-1 text-sm text-zinc-500">Orders, private try-on images, credits, and privacy controls.</p>
        </div>
        <p className="text-[11px] uppercase tracking-[0.12em] text-zinc-400">{user?.vipTier} member</p>
      </div>

      <Tabs value={tab} onValueChange={(value) => setParams({ tab: value })} className="mt-8">
        <TabsList className="w-full justify-start overflow-x-auto sm:w-auto">
          {tabs.map((item) => (
            <TabsTrigger key={item.value} value={item.value}>
              <item.icon className="mr-1.5 h-3.5 w-3.5" />
              {item.label}
            </TabsTrigger>
          ))}
        </TabsList>
        <div className="mt-6">
          <TabsContent value="profile"><ProfileTab /></TabsContent>
          <TabsContent value="orders"><CustomerOrdersTab /></TabsContent>
          <TabsContent value="tryon"><TryOnHistoryTab /></TabsContent>
          <TabsContent value="privacy"><PrivacyTab /></TabsContent>
        </div>
      </Tabs>
    </div>
  );
}
