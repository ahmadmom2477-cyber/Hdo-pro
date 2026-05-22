import { useGetDashboardStats, useGetExpiryWatchlist, useGetFinanceSummary } from "@workspace/api-client-react";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { AlertTriangle, Activity, Users, Building, FileText, CreditCard } from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { useI18n } from "@/lib/i18n";

export default function Dashboard() {
  const { data: stats } = useGetDashboardStats();
  const { data: watchlistData } = useGetExpiryWatchlist();
  const { data: finance } = useGetFinanceSummary();
  const { t } = useI18n();

  const watchlist = Array.isArray(watchlistData) ? watchlistData : [];

  return (
    <div className="space-y-8 max-w-7xl mx-auto">
      <div>
        <h1 className="text-3xl font-semibold tracking-tight">{t.dashboard.title}</h1>
        <p className="text-muted-foreground mt-2">{t.dashboard.subtitle}</p>
      </div>

      <div className="grid gap-4 md:grid-cols-2 lg:grid-cols-4">
        <Card className="bg-card">
          <CardHeader className="flex flex-row items-center justify-between pb-2 space-y-0">
            <CardTitle className="text-sm font-medium text-muted-foreground">{t.dashboard.totalCompanies}</CardTitle>
            <Building className="w-4 h-4 text-primary" />
          </CardHeader>
          <CardContent>
            <div className="text-2xl font-bold">{stats?.totalCompanies || 0}</div>
          </CardContent>
        </Card>
        <Card className="bg-card">
          <CardHeader className="flex flex-row items-center justify-between pb-2 space-y-0">
            <CardTitle className="text-sm font-medium text-muted-foreground">{t.dashboard.totalEmployees}</CardTitle>
            <Users className="w-4 h-4 text-primary" />
          </CardHeader>
          <CardContent>
            <div className="text-2xl font-bold">{stats?.totalEmployees || 0}</div>
          </CardContent>
        </Card>
        <Card className="bg-card">
          <CardHeader className="flex flex-row items-center justify-between pb-2 space-y-0">
            <CardTitle className="text-sm font-medium text-muted-foreground">{t.dashboard.totalDocuments}</CardTitle>
            <FileText className="w-4 h-4 text-primary" />
          </CardHeader>
          <CardContent>
            <div className="text-2xl font-bold">{stats?.totalDocuments || 0}</div>
          </CardContent>
        </Card>
        <Card className="bg-card border-primary/20">
          <CardHeader className="flex flex-row items-center justify-between pb-2 space-y-0">
            <CardTitle className="text-sm font-medium text-primary">{t.dashboard.totalRevenue}</CardTitle>
            <CreditCard className="w-4 h-4 text-primary" />
          </CardHeader>
          <CardContent>
            <div className="text-2xl font-bold text-primary">AED {finance?.totalRevenue?.toLocaleString() || 0}</div>
          </CardContent>
        </Card>
      </div>

      <div className="grid gap-8 md:grid-cols-2">
        <Card className="border-destructive/30">
          <CardHeader>
            <CardTitle className="flex items-center gap-2 text-destructive">
              <AlertTriangle className="w-5 h-5" />
              {t.dashboard.expiryWatchlist}
            </CardTitle>
          </CardHeader>
          <CardContent>
            <div className="space-y-4">
              {watchlist.length === 0 ? (
                <p className="text-sm text-muted-foreground">{t.dashboard.noExpiring}</p>
              ) : (
                watchlist.map((item) => (
                  <div key={(item as any).documentId ?? (item as any).id} className="flex items-center justify-between p-3 rounded-lg border bg-card/50">
                    <div>
                      <div className="font-medium text-sm">{item.documentName}</div>
                      <div className="text-xs text-muted-foreground">{item.employeeName} • {item.companyName}</div>
                    </div>
                    <Badge variant={item.daysUntilExpiry <= 3 ? "destructive" : "secondary"} className={item.daysUntilExpiry > 3 && item.daysUntilExpiry <= 7 ? "bg-amber-500/20 text-amber-500 hover:bg-amber-500/30" : ""}>
                      {item.daysUntilExpiry} {t.common.days}
                    </Badge>
                  </div>
                ))
              )}
            </div>
          </CardContent>
        </Card>

        <Card>
          <CardHeader>
            <CardTitle className="flex items-center gap-2">
              <Activity className="w-5 h-5 text-primary" />
              {t.dashboard.financialOverview}
            </CardTitle>
          </CardHeader>
          <CardContent>
            <div className="space-y-6">
              <div>
                <div className="flex justify-between text-sm mb-2">
                  <span className="text-muted-foreground">{t.dashboard.outstanding}</span>
                  <span className="font-medium">AED {finance?.totalOutstanding?.toLocaleString() || 0}</span>
                </div>
                <div className="h-2 rounded-full bg-muted overflow-hidden">
                  <div className="h-full bg-destructive" style={{ width: `${(finance?.totalOutstanding || 0) / (finance?.totalRevenue || 1) * 100}%` }} />
                </div>
              </div>
            </div>
          </CardContent>
        </Card>
      </div>
    </div>
  );
}
