"use client";

import { useMemo } from "react";
import { NusartaChatBot } from "@/components/NusartaChatBot";
import type { BotAction, BotWorkspaceSnapshot } from "@/lib/chatbot-engine";
import {
  computeFinancialHealthScore,
  computeMonthEndForecast,
  detectDuplicateTransactions,
} from "@/lib/insights-engine";
import { computeBudgetAlerts, computeMonthlyInsight } from "@/lib/smart-features";
import { useWorkspace } from "./WorkspaceContext";

export function WorkspaceChatBot() {
  const {
    user,
    data,
    pinConfigured,
    localePrefs,
    setActiveTab,
    openTour,
    openAddAccount,
    openAddTransaction,
    openPinSetup,
  } = useWorkspace();

  const snapshot: BotWorkspaceSnapshot = useMemo(() => {
    const activeAccounts = data.accounts.filter((a) => !a.is_archived);
    const totalBalance = activeAccounts.reduce((sum, a) => sum + a.balance, 0);

    const now = new Date();
    const curY = now.getFullYear();
    const curM = now.getMonth();
    let monthIncome = 0;
    let monthExpense = 0;
    for (const tx of data.transactions) {
      const d = new Date(tx.occurred_at);
      if (d.getFullYear() === curY && d.getMonth() === curM) {
        if (tx.kind === "income") monthIncome += tx.amount;
        if (tx.kind === "expense") monthExpense += tx.amount;
      }
    }

    const health = computeFinancialHealthScore({
      monthIncome,
      monthExpense,
      totalLiquidBalance: totalBalance,
      budgets: data.budgets,
      transactions: data.transactions,
      pinConfigured,
    });
    const forecast = computeMonthEndForecast(data.transactions, totalBalance);
    const monthlyInsight = computeMonthlyInsight(data.transactions, data.categories);
    const budgetAlerts = computeBudgetAlerts(data.budgets, data.transactions, data.categories);
    const duplicates = detectDuplicateTransactions(data.transactions);

    const displayName =
      data.profile?.display_name?.trim() ||
      (typeof user?.user_metadata?.display_name === "string"
        ? user.user_metadata.display_name
        : null) ||
      user?.email?.split("@")[0] ||
      "Pengguna";

    const topAlert = budgetAlerts[0];
    const topBudgetAlertText = topAlert
      ? `${topAlert.categoryName} sudah ${topAlert.percent}% dari batas`
      : null;

    return {
      displayName,
      currency: localePrefs.currency || "IDR",
      totalBalance,
      accountCount: activeAccounts.length,
      topAccounts: activeAccounts.slice(0, 4).map((a) => ({
        name: a.display_name || a.name,
        balance: a.balance,
        currency: a.currency_code,
      })),
      monthIncome,
      monthExpense,
      topCategoryName: monthlyInsight.topCategoryName,
      topCategoryAmount: monthlyInsight.topCategoryAmount,
      healthScore: health.score,
      healthGrade: health.grade,
      savingsRate: health.savingsRate,
      projectedEndBalance: forecast.projectedEndBalance,
      isDeficitRisk: forecast.isDeficitRisk,
      budgetAlertCount: budgetAlerts.length,
      topBudgetAlertText,
      duplicateCount: duplicates.length,
      pinConfigured,
    };
  }, [data, user, pinConfigured, localePrefs.currency]);

  function handleAction(action: BotAction) {
    if (action.tab) {
      setActiveTab(action.tab);
      return;
    }
    if (action.command === "openTour") openTour();
    else if (action.command === "addAccount") openAddAccount();
    else if (action.command === "addTransaction") openAddTransaction("expense");
    else if (action.command === "openPin") openPinSetup();
  }

  return <NusartaChatBot inWorkspace workspace={snapshot} onAction={handleAction} />;
}
