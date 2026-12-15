'use client';

import React, { useState, useEffect } from 'react';
import { WhatsAppSubTab } from './types';
import { useAdmin } from '../context/AdminContext';
import { useWhatsAppDashboard } from './hooks/useWhatsAppDashboard';
import { usePersonTimeline } from './hooks/usePersonTimeline';
import { useWhatsAppBroadcasts } from './hooks/useWhatsAppBroadcasts';
import { useWhatsAppTemplates } from './hooks/useWhatsAppTemplates';
import { useWhatsAppLogs } from './hooks/useWhatsAppLogs';
import { WhatsAppHeader } from './components/WhatsAppHeader';
import { WhatsAppDashboardTab } from './components/WhatsAppDashboardTab';
import { WhatsAppInbox } from './WhatsAppInbox';
import { WhatsAppTemplatesTab } from './components/WhatsAppTemplatesTab';
import { WhatsAppLogsTab } from './components/WhatsAppLogsTab';
import { WhatsAppDeepAnalyticsTab } from './components/WhatsAppDeepAnalyticsTab';
import { PersonTimelineModal } from './components/PersonTimelineModal';
import { EventBroadcastModal } from './components/EventBroadcastModal';
import { PostEventMemoriesModal } from './components/PostEventMemoriesModal';
import { SpecificNumbersModal } from './components/SpecificNumbersModal';
import { LoadErrorBanner } from '../../../components/admin/LoadErrorBanner';

export const WhatsAppPage: React.FC<{ isSectionActive?: boolean }> = ({
  isSectionActive = true
}) => {
  const { hasFeature, selectedProgramId } = useAdmin();
  const canAccessInbox = hasFeature('whatsapp_inbox');
  const [activeTab, setActiveTab] = useState<WhatsAppSubTab>('dashboard');

  // If Support Inbox is disabled dynamically while viewed as a sub-tab, fall back to Delivery Dashboard
  useEffect(() => {
    if (!canAccessInbox && activeTab === 'inbox') {
      setActiveTab('dashboard');
    }
  }, [canAccessInbox, activeTab]);

  const handleSelectTab = (tab: WhatsAppSubTab) => {
    setActiveTab(tab);
  };

  const dashboard = useWhatsAppDashboard(isSectionActive && activeTab === 'dashboard');
  const timeline = usePersonTimeline();

  const handleRefreshAll = () => {
    dashboard.fetchDashboardData(dashboard.selectedEventId);
    dashboard.fetchRegistrations(dashboard.selectedEventId, dashboard.pagination.page);
  };

  const broadcasts = useWhatsAppBroadcasts({
    selectedEventId: dashboard.selectedEventId,
    onRefresh: handleRefreshAll
  });

  const templatesState = useWhatsAppTemplates(isSectionActive && (activeTab === 'templates' || activeTab === 'inbox'));
  const logsState = useWhatsAppLogs(isSectionActive && activeTab === 'logs', selectedProgramId);

  return (
    <div className="space-y-3 sm:space-y-5 max-w-7xl mx-auto pb-4 lg:pb-16">
      {/* 1. Header & Tab Navigation */}
      <WhatsAppHeader activeTab={activeTab} onSelectTab={handleSelectTab} isActive={isSectionActive} />

      {/* 2. Sub-Tab Views */}
      {activeTab === 'dashboard' && dashboard.loadError && (
        <LoadErrorBanner
          title="Could not load WhatsApp delivery figures"
          gujaratiTitle="WhatsApp આંકડા લોડ થયા નથી"
          message={dashboard.loadError}
          hasStaleData={Boolean(dashboard.dashboardData)}
          onRetry={handleRefreshAll}
          retrying={dashboard.loadingDashboard}
        />
      )}
      {activeTab === 'logs' && logsState.logsError && (
        <LoadErrorBanner
          title="Could not load the message log"
          gujaratiTitle="મેસેજ લોગ લોડ થયો નથી"
          message={logsState.logsError}
          hasStaleData={logsState.logs.length > 0}
          onRetry={logsState.fetchLogs}
          retrying={logsState.loadingLogs}
        />
      )}
      {activeTab === 'dashboard' && (
        <WhatsAppDashboardTab
          events={dashboard.events}
          selectedEventId={dashboard.selectedEventId}
          selectedEventName={dashboard.selectedEventName}
          onSelectEvent={dashboard.handleSelectEvent}
          dashboardData={dashboard.dashboardData}
          loadingDashboard={dashboard.loadingDashboard}
          registrations={dashboard.registrations}
          loadingRegistrations={dashboard.loadingRegistrations}
          pagination={dashboard.pagination}
          searchQuery={dashboard.searchQuery}
          onSearchChange={dashboard.setSearchQuery}
          paymentFilter={dashboard.paymentFilter}
          onPaymentFilterChange={dashboard.setPaymentFilter}
          healthFilter={dashboard.healthFilter}
          onHealthFilterChange={dashboard.setHealthFilter}
          runningWorker={dashboard.runningWorker}
          onRunWorker={dashboard.handleRunWorker}
          retryingFailed={dashboard.retryingFailed}
          onRetryFailed={dashboard.handleRetryAllFailed}
          onRefresh={handleRefreshAll}
          onPageChange={(page) => dashboard.fetchRegistrations(dashboard.selectedEventId, page)}
          onOpenTimeline={timeline.openPersonDrawer}
          onOpenBroadcastModal={() => {
            broadcasts.setShowBroadcastModal(true);
            broadcasts.handlePreviewBroadcast();
          }}
          onOpenSpecificBroadcastModal={() => {
            broadcasts.setShowSpecificBroadcastModal(true);
            broadcasts.setSpecificPreviewData(null);
          }}
          onOpenPostEventModal={broadcasts.handleOpenPostEventModal}
        />
      )}

      {canAccessInbox && activeTab === 'inbox' && (
        <WhatsAppInbox
          events={dashboard.events}
          metaTemplates={templatesState.metaTemplates}
          onOpenTimeline={timeline.openPersonDrawer}
          isActive={isSectionActive && activeTab === 'inbox'}
        />
      )}

      {activeTab === 'analytics' && (
        <WhatsAppDeepAnalyticsTab
          events={dashboard.events}
          initialEventId={dashboard.selectedEventId}
        />
      )}

      {activeTab === 'templates' && (
        <WhatsAppTemplatesTab
          metaTemplates={templatesState.metaTemplates}
          submissions={templatesState.submissions}
          selectedSubmissionId={templatesState.selectedSubmissionId}
          onSelectSubmission={templatesState.handleSelectSubmission}
          customPhone={templatesState.customPhone}
          onPhoneChange={templatesState.setCustomPhone}
          customName={templatesState.customName}
          onNameChange={templatesState.setCustomName}
          selectedTemplateKey={templatesState.selectedTemplateKey}
          onSelectTemplateKey={templatesState.setSelectedTemplateKey}
          sendingTest={templatesState.sendingTest}
          dispatchResult={templatesState.dispatchResult}
          onSendTestMessage={templatesState.handleSendTestMessage}
          activeTemplateObj={templatesState.activeTemplateObj}
        />
      )}

      {activeTab === 'logs' && (
        <WhatsAppLogsTab
          filteredLogs={logsState.filteredLogs}
          loadingLogs={logsState.loadingLogs}
          onRefreshLogs={logsState.fetchLogs}
          logSearch={logsState.logSearch}
          onSearchChange={logsState.setLogSearch}
          logStatusFilter={logsState.logStatusFilter}
          onStatusFilterChange={logsState.setLogStatusFilter}
        />
      )}

      {/* 3. Modals & Drawers */}
      <PersonTimelineModal
        selectedInquiryId={timeline.selectedInquiryId}
        timelineData={timeline.timelineData}
        loadingTimeline={timeline.loadingTimeline}
        resendingKey={timeline.resendingKey}
        resendStatus={timeline.resendStatus}
        onClose={timeline.closePersonDrawer}
        onResend={timeline.handleResend}
      />

      <EventBroadcastModal
        isOpen={broadcasts.showBroadcastModal}
        onClose={() => broadcasts.setShowBroadcastModal(false)}
        broadcastAudience={broadcasts.broadcastAudience}
        onAudienceChange={(aud) => {
          broadcasts.setBroadcastAudience(aud);
          setTimeout(() => broadcasts.handlePreviewBroadcast(aud), 50);
        }}
        broadcastPreview={broadcasts.broadcastPreview}
        previewingBroadcast={broadcasts.previewingBroadcast}
        broadcastTemplateKey={broadcasts.broadcastTemplateKey}
        onTemplateKeyChange={broadcasts.setBroadcastTemplateKey}
        broadcastCustomMsg={broadcasts.broadcastCustomMsg}
        onCustomMsgChange={broadcasts.setBroadcastCustomMsg}
        sendingBroadcast={broadcasts.sendingBroadcast}
        onSendBroadcast={broadcasts.handleSendBroadcast}
      />

      <PostEventMemoriesModal
        isOpen={broadcasts.showPostEventModal}
        onClose={() => broadcasts.setShowPostEventModal(false)}
        loadingPostEventStatus={broadcasts.loadingPostEventStatus}
        postEventStatus={broadcasts.postEventStatus}
        postEventGalleryUrl={broadcasts.postEventGalleryUrl}
        onGalleryUrlChange={broadcasts.setPostEventGalleryUrl}
        sendingPostEvent={broadcasts.sendingPostEvent}
        onSendPostEvent={broadcasts.handleSendPostEvent}
      />

      <SpecificNumbersModal
        isOpen={broadcasts.showSpecificBroadcastModal}
        onClose={() => broadcasts.setShowSpecificBroadcastModal(false)}
        rawSpecificNumbers={broadcasts.rawSpecificNumbers}
        onRawNumbersChange={(val) => {
          broadcasts.setRawSpecificNumbers(val);
          broadcasts.setSpecificPreviewData(null);
        }}
        specificBroadcastMode={broadcasts.specificBroadcastMode}
        onModeChange={(mode) => {
          broadcasts.setSpecificBroadcastMode(mode);
          broadcasts.setSpecificPreviewData(null);
        }}
        specificBroadcastTemplate={broadcasts.specificBroadcastTemplate}
        onTemplateChange={(tpl) => {
          broadcasts.setSpecificBroadcastTemplate(tpl);
          broadcasts.setSpecificPreviewData(null);
        }}
        specificBroadcastMessage={broadcasts.specificBroadcastMessage}
        onMessageChange={broadcasts.setSpecificBroadcastMessage}
        metaTemplates={templatesState.metaTemplates}
        loadingSpecificPreview={broadcasts.loadingSpecificPreview}
        onPreviewSpecific={broadcasts.handlePreviewSpecific}
        specificPreviewData={broadcasts.specificPreviewData}
        sendingSpecificBroadcast={broadcasts.sendingSpecificBroadcast}
        onSendSpecific={broadcasts.handleSendSpecific}
      />
    </div>
  );
};
