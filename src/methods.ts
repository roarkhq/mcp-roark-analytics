// File generated from our OpenAPI spec by Stainless. See CONTRIBUTING.md for details.

import { McpOptions } from './options';

export type SdkMethod = {
  clientCallName: string;
  fullyQualifiedName: string;
  httpMethod?: 'get' | 'post' | 'put' | 'patch' | 'delete' | 'query';
  httpPath?: string;
};

export const sdkMethods: SdkMethod[] = [
  {
    clientCallName: 'client.health.get',
    fullyQualifiedName: 'health.get',
    httpMethod: 'get',
    httpPath: '/health',
  },
  {
    clientCallName: 'client.me.createAPIKey',
    fullyQualifiedName: 'me.createAPIKey',
    httpMethod: 'post',
    httpPath: '/v1/me/api-keys',
  },
  {
    clientCallName: 'client.me.get',
    fullyQualifiedName: 'me.get',
    httpMethod: 'get',
    httpPath: '/v1/me',
  },
  {
    clientCallName: 'client.me.listAPIKeys',
    fullyQualifiedName: 'me.listAPIKeys',
    httpMethod: 'get',
    httpPath: '/v1/me/api-keys',
  },
  {
    clientCallName: 'client.me.revokeAPIKey',
    fullyQualifiedName: 'me.revokeAPIKey',
    httpMethod: 'delete',
    httpPath: '/v1/me/api-keys/{id}',
  },
  {
    clientCallName: 'client.project.list',
    fullyQualifiedName: 'project.list',
    httpMethod: 'get',
    httpPath: '/v1/projects',
  },
  {
    clientCallName: 'client.usage.get',
    fullyQualifiedName: 'usage.get',
    httpMethod: 'get',
    httpPath: '/v1/usage',
  },
  {
    clientCallName: 'client.conversation.getByID',
    fullyQualifiedName: 'conversation.getByID',
    httpMethod: 'get',
    httpPath: '/v1/conversation/{conversationId}',
  },
  {
    clientCallName: 'client.call.create',
    fullyQualifiedName: 'call.create',
    httpMethod: 'post',
    httpPath: '/v1/call',
  },
  {
    clientCallName: 'client.call.list',
    fullyQualifiedName: 'call.list',
    httpMethod: 'get',
    httpPath: '/v1/call',
  },
  {
    clientCallName: 'client.call.delete',
    fullyQualifiedName: 'call.delete',
    httpMethod: 'delete',
    httpPath: '/v1/call/{callId}',
  },
  {
    clientCallName: 'client.call.appendToolInvocations',
    fullyQualifiedName: 'call.appendToolInvocations',
    httpMethod: 'post',
    httpPath: '/v1/call/{callId}/tool-invocations',
  },
  {
    clientCallName: 'client.call.batchDelete',
    fullyQualifiedName: 'call.batchDelete',
    httpMethod: 'post',
    httpPath: '/v1/call/batch-delete',
  },
  {
    clientCallName: 'client.call.getByID',
    fullyQualifiedName: 'call.getByID',
    httpMethod: 'get',
    httpPath: '/v1/call/{callId}',
  },
  {
    clientCallName: 'client.call.getCost',
    fullyQualifiedName: 'call.getCost',
    httpMethod: 'get',
    httpPath: '/v1/call/{callId}/cost',
  },
  {
    clientCallName: 'client.call.getTranscript',
    fullyQualifiedName: 'call.getTranscript',
    httpMethod: 'get',
    httpPath: '/v1/call/{callId}/transcript',
  },
  {
    clientCallName: 'client.call.listMetrics',
    fullyQualifiedName: 'call.listMetrics',
    httpMethod: 'get',
    httpPath: '/v1/call/{callId}/metrics',
  },
  {
    clientCallName: 'client.call.listSentimentRuns',
    fullyQualifiedName: 'call.listSentimentRuns',
    httpMethod: 'get',
    httpPath: '/v1/call/{callId}/sentiment-run',
  },
  {
    clientCallName: 'client.call.updateProperties',
    fullyQualifiedName: 'call.updateProperties',
    httpMethod: 'patch',
    httpPath: '/v1/call/{callId}/properties',
  },
  {
    clientCallName: 'client.analytics.getSchema',
    fullyQualifiedName: 'analytics.getSchema',
    httpMethod: 'get',
    httpPath: '/v1/analytics/schema',
  },
  {
    clientCallName: 'client.analytics.query',
    fullyQualifiedName: 'analytics.query',
    httpMethod: 'post',
    httpPath: '/v1/analytics/query',
  },
  {
    clientCallName: 'client.dashboard.create',
    fullyQualifiedName: 'dashboard.create',
    httpMethod: 'post',
    httpPath: '/v1/dashboard',
  },
  {
    clientCallName: 'client.dashboard.update',
    fullyQualifiedName: 'dashboard.update',
    httpMethod: 'put',
    httpPath: '/v1/dashboard/{dashboardId}',
  },
  {
    clientCallName: 'client.dashboard.list',
    fullyQualifiedName: 'dashboard.list',
    httpMethod: 'get',
    httpPath: '/v1/dashboard',
  },
  {
    clientCallName: 'client.dashboard.delete',
    fullyQualifiedName: 'dashboard.delete',
    httpMethod: 'delete',
    httpPath: '/v1/dashboard/{dashboardId}',
  },
  {
    clientCallName: 'client.dashboard.createWidget',
    fullyQualifiedName: 'dashboard.createWidget',
    httpMethod: 'post',
    httpPath: '/v1/dashboard/{dashboardId}/widget',
  },
  {
    clientCallName: 'client.dashboard.deleteWidget',
    fullyQualifiedName: 'dashboard.deleteWidget',
    httpMethod: 'delete',
    httpPath: '/v1/dashboard/{dashboardId}/widget/{widgetId}',
  },
  {
    clientCallName: 'client.dashboard.getByID',
    fullyQualifiedName: 'dashboard.getByID',
    httpMethod: 'get',
    httpPath: '/v1/dashboard/{dashboardId}',
  },
  {
    clientCallName: 'client.dashboard.getData',
    fullyQualifiedName: 'dashboard.getData',
    httpMethod: 'get',
    httpPath: '/v1/dashboard/{dashboardId}/data',
  },
  {
    clientCallName: 'client.dashboard.getWidgetData',
    fullyQualifiedName: 'dashboard.getWidgetData',
    httpMethod: 'get',
    httpPath: '/v1/dashboard/{dashboardId}/widget/{widgetId}/data',
  },
  {
    clientCallName: 'client.dashboard.updateWidget',
    fullyQualifiedName: 'dashboard.updateWidget',
    httpMethod: 'put',
    httpPath: '/v1/dashboard/{dashboardId}/widget/{widgetId}',
  },
  {
    clientCallName: 'client.liveReport.create',
    fullyQualifiedName: 'liveReport.create',
    httpMethod: 'post',
    httpPath: '/v1/live-report',
  },
  {
    clientCallName: 'client.liveReport.update',
    fullyQualifiedName: 'liveReport.update',
    httpMethod: 'patch',
    httpPath: '/v1/live-report/{reportId}',
  },
  {
    clientCallName: 'client.liveReport.list',
    fullyQualifiedName: 'liveReport.list',
    httpMethod: 'get',
    httpPath: '/v1/live-report',
  },
  {
    clientCallName: 'client.liveReport.delete',
    fullyQualifiedName: 'liveReport.delete',
    httpMethod: 'delete',
    httpPath: '/v1/live-report/{reportId}',
  },
  {
    clientCallName: 'client.liveReport.getByID',
    fullyQualifiedName: 'liveReport.getByID',
    httpMethod: 'get',
    httpPath: '/v1/live-report/{reportId}',
  },
  {
    clientCallName: 'client.liveReport.getDocument',
    fullyQualifiedName: 'liveReport.getDocument',
    httpMethod: 'get',
    httpPath: '/v1/live-report/{reportId}/document/{documentId}',
  },
  {
    clientCallName: 'client.liveReport.listDocuments',
    fullyQualifiedName: 'liveReport.listDocuments',
    httpMethod: 'get',
    httpPath: '/v1/live-report/{reportId}/document',
  },
  {
    clientCallName: 'client.liveReport.run',
    fullyQualifiedName: 'liveReport.run',
    httpMethod: 'post',
    httpPath: '/v1/live-report/{reportId}/generate',
  },
  {
    clientCallName: 'client.metric.createDefinition',
    fullyQualifiedName: 'metric.createDefinition',
    httpMethod: 'post',
    httpPath: '/v1/metric/definitions',
  },
  {
    clientCallName: 'client.metric.createPronunciationList',
    fullyQualifiedName: 'metric.createPronunciationList',
    httpMethod: 'post',
    httpPath: '/v1/metric/pronunciation-lists',
  },
  {
    clientCallName: 'client.metric.deletePronunciationList',
    fullyQualifiedName: 'metric.deletePronunciationList',
    httpMethod: 'delete',
    httpPath: '/v1/metric/pronunciation-lists/{listId}',
  },
  {
    clientCallName: 'client.metric.getPronunciationList',
    fullyQualifiedName: 'metric.getPronunciationList',
    httpMethod: 'get',
    httpPath: '/v1/metric/pronunciation-lists/{listId}',
  },
  {
    clientCallName: 'client.metric.listDefinitions',
    fullyQualifiedName: 'metric.listDefinitions',
    httpMethod: 'get',
    httpPath: '/v1/metric/definitions',
  },
  {
    clientCallName: 'client.metric.listPronunciationLists',
    fullyQualifiedName: 'metric.listPronunciationLists',
    httpMethod: 'get',
    httpPath: '/v1/metric/pronunciation-lists',
  },
  {
    clientCallName: 'client.metric.replacePronunciationListEntries',
    fullyQualifiedName: 'metric.replacePronunciationListEntries',
    httpMethod: 'put',
    httpPath: '/v1/metric/pronunciation-lists/{listId}/entries',
  },
  {
    clientCallName: 'client.metric.updateDefinition',
    fullyQualifiedName: 'metric.updateDefinition',
    httpMethod: 'put',
    httpPath: '/v1/metric/definitions/{idOrSlug}',
  },
  {
    clientCallName: 'client.metric.updatePronunciationList',
    fullyQualifiedName: 'metric.updatePronunciationList',
    httpMethod: 'put',
    httpPath: '/v1/metric/pronunciation-lists/{listId}',
  },
  {
    clientCallName: 'client.metricPolicy.create',
    fullyQualifiedName: 'metricPolicy.create',
    httpMethod: 'post',
    httpPath: '/v1/metric/policies',
  },
  {
    clientCallName: 'client.metricPolicy.update',
    fullyQualifiedName: 'metricPolicy.update',
    httpMethod: 'put',
    httpPath: '/v1/metric/policies/{policyId}',
  },
  {
    clientCallName: 'client.metricPolicy.list',
    fullyQualifiedName: 'metricPolicy.list',
    httpMethod: 'get',
    httpPath: '/v1/metric/policies',
  },
  {
    clientCallName: 'client.metricPolicy.delete',
    fullyQualifiedName: 'metricPolicy.delete',
    httpMethod: 'delete',
    httpPath: '/v1/metric/policies/{policyId}',
  },
  {
    clientCallName: 'client.metricPolicy.getByID',
    fullyQualifiedName: 'metricPolicy.getByID',
    httpMethod: 'get',
    httpPath: '/v1/metric/policies/{policyId}',
  },
  {
    clientCallName: 'client.voiceCompliance.update',
    fullyQualifiedName: 'voiceCompliance.update',
    httpMethod: 'put',
    httpPath: '/v1/voice-compliance',
  },
  {
    clientCallName: 'client.voiceCompliance.get',
    fullyQualifiedName: 'voiceCompliance.get',
    httpMethod: 'get',
    httpPath: '/v1/voice-compliance',
  },
  {
    clientCallName: 'client.metricCollectionJob.create',
    fullyQualifiedName: 'metricCollectionJob.create',
    httpMethod: 'post',
    httpPath: '/v1/metric/collection-jobs',
  },
  {
    clientCallName: 'client.metricCollectionJob.list',
    fullyQualifiedName: 'metricCollectionJob.list',
    httpMethod: 'get',
    httpPath: '/v1/metric/collection-jobs',
  },
  {
    clientCallName: 'client.metricCollectionJob.cancel',
    fullyQualifiedName: 'metricCollectionJob.cancel',
    httpMethod: 'post',
    httpPath: '/v1/metric/collection-jobs/{jobId}/cancel',
  },
  {
    clientCallName: 'client.metricCollectionJob.estimate',
    fullyQualifiedName: 'metricCollectionJob.estimate',
    httpMethod: 'post',
    httpPath: '/v1/metric/collection-jobs/estimate',
  },
  {
    clientCallName: 'client.metricCollectionJob.getByID',
    fullyQualifiedName: 'metricCollectionJob.getByID',
    httpMethod: 'get',
    httpPath: '/v1/metric/collection-jobs/{jobId}',
  },
  {
    clientCallName: 'client.metricVariant.create',
    fullyQualifiedName: 'metricVariant.create',
    httpMethod: 'post',
    httpPath: '/v1/metric/definitions/{idOrSlug}/variants',
  },
  {
    clientCallName: 'client.metricVariant.update',
    fullyQualifiedName: 'metricVariant.update',
    httpMethod: 'put',
    httpPath: '/v1/metric/definitions/{idOrSlug}/variants/{variantId}',
  },
  {
    clientCallName: 'client.metricVariant.list',
    fullyQualifiedName: 'metricVariant.list',
    httpMethod: 'get',
    httpPath: '/v1/metric/definitions/{idOrSlug}/variants',
  },
  {
    clientCallName: 'client.metricVariant.delete',
    fullyQualifiedName: 'metricVariant.delete',
    httpMethod: 'delete',
    httpPath: '/v1/metric/definitions/{idOrSlug}/variants/{variantId}',
  },
  {
    clientCallName: 'client.metricVariant.getByID',
    fullyQualifiedName: 'metricVariant.getByID',
    httpMethod: 'get',
    httpPath: '/v1/metric/definitions/{idOrSlug}/variants/{variantId}',
  },
  {
    clientCallName: 'client.simulation.answerResourceGeneration',
    fullyQualifiedName: 'simulation.answerResourceGeneration',
    httpMethod: 'post',
    httpPath: '/v1/simulation/generations/resources/{generationId}/answer',
  },
  {
    clientCallName: 'client.simulation.cancelResourceGeneration',
    fullyQualifiedName: 'simulation.cancelResourceGeneration',
    httpMethod: 'post',
    httpPath: '/v1/simulation/generations/resources/{generationId}/cancel',
  },
  {
    clientCallName: 'client.simulation.generateResources',
    fullyQualifiedName: 'simulation.generateResources',
    httpMethod: 'post',
    httpPath: '/v1/simulation/generations/resources',
  },
  {
    clientCallName: 'client.simulation.getResourceGeneration',
    fullyQualifiedName: 'simulation.getResourceGeneration',
    httpMethod: 'get',
    httpPath: '/v1/simulation/generations/resources/{generationId}',
  },
  {
    clientCallName: 'client.simulation.guideResourceGeneration',
    fullyQualifiedName: 'simulation.guideResourceGeneration',
    httpMethod: 'post',
    httpPath: '/v1/simulation/generations/resources/{generationId}/guidance',
  },
  {
    clientCallName: 'client.simulation.listResourceGenerations',
    fullyQualifiedName: 'simulation.listResourceGenerations',
    httpMethod: 'get',
    httpPath: '/v1/simulation/generations/resources',
  },
  {
    clientCallName: 'client.simulation.mockTool',
    fullyQualifiedName: 'simulation.mockTool',
    httpMethod: 'post',
    httpPath: '/v1/simulation/tool-mock',
  },
  {
    clientCallName: 'client.simulation.run',
    fullyQualifiedName: 'simulation.run',
    httpMethod: 'post',
    httpPath: '/v1/simulation/run',
  },
  {
    clientCallName: 'client.simulationJob.getByID',
    fullyQualifiedName: 'simulationJob.getByID',
    httpMethod: 'get',
    httpPath: '/v1/simulation/job/{jobId}',
  },
  {
    clientCallName: 'client.simulationJob.lookup',
    fullyQualifiedName: 'simulationJob.lookup',
    httpMethod: 'get',
    httpPath: '/v1/simulation/job/lookup',
  },
  {
    clientCallName: 'client.simulationJobToolMock.list',
    fullyQualifiedName: 'simulationJobToolMock.list',
    httpMethod: 'get',
    httpPath: '/v1/simulation/job/{jobId}/tool-mock',
  },
  {
    clientCallName: 'client.simulationAudioClip.list',
    fullyQualifiedName: 'simulationAudioClip.list',
    httpMethod: 'get',
    httpPath: '/v1/simulation/audio-clip',
  },
  {
    clientCallName: 'client.simulationPhoneNumber.list',
    fullyQualifiedName: 'simulationPhoneNumber.list',
    httpMethod: 'get',
    httpPath: '/v1/simulation/phone-number',
  },
  {
    clientCallName: 'client.simulationToolFixture.create',
    fullyQualifiedName: 'simulationToolFixture.create',
    httpMethod: 'post',
    httpPath: '/v1/simulation/tool-fixture',
  },
  {
    clientCallName: 'client.simulationToolFixture.update',
    fullyQualifiedName: 'simulationToolFixture.update',
    httpMethod: 'put',
    httpPath: '/v1/simulation/tool-fixture/{fixtureId}',
  },
  {
    clientCallName: 'client.simulationToolFixture.list',
    fullyQualifiedName: 'simulationToolFixture.list',
    httpMethod: 'get',
    httpPath: '/v1/simulation/tool-fixture',
  },
  {
    clientCallName: 'client.simulationToolFixture.delete',
    fullyQualifiedName: 'simulationToolFixture.delete',
    httpMethod: 'delete',
    httpPath: '/v1/simulation/tool-fixture/{fixtureId}',
  },
  {
    clientCallName: 'client.simulationGroup.create',
    fullyQualifiedName: 'simulationGroup.create',
    httpMethod: 'post',
    httpPath: '/v1/simulation/group',
  },
  {
    clientCallName: 'client.simulationGroup.update',
    fullyQualifiedName: 'simulationGroup.update',
    httpMethod: 'put',
    httpPath: '/v1/simulation/group/{groupId}',
  },
  {
    clientCallName: 'client.simulationGroup.list',
    fullyQualifiedName: 'simulationGroup.list',
    httpMethod: 'get',
    httpPath: '/v1/simulation/group',
  },
  {
    clientCallName: 'client.simulationGroup.delete',
    fullyQualifiedName: 'simulationGroup.delete',
    httpMethod: 'delete',
    httpPath: '/v1/simulation/group/{groupId}',
  },
  {
    clientCallName: 'client.simulationGroup.getByID',
    fullyQualifiedName: 'simulationGroup.getByID',
    httpMethod: 'get',
    httpPath: '/v1/simulation/group/{groupId}',
  },
  {
    clientCallName: 'client.simulationGroup.run',
    fullyQualifiedName: 'simulationGroup.run',
    httpMethod: 'post',
    httpPath: '/v1/simulation/group/{groupId}/run',
  },
  {
    clientCallName: 'client.simulationRunGroup.create',
    fullyQualifiedName: 'simulationRunGroup.create',
    httpMethod: 'post',
    httpPath: '/v1/simulation/run-group',
  },
  {
    clientCallName: 'client.simulationRunGroup.list',
    fullyQualifiedName: 'simulationRunGroup.list',
    httpMethod: 'get',
    httpPath: '/v1/simulation/run-group',
  },
  {
    clientCallName: 'client.simulationRunGroup.delete',
    fullyQualifiedName: 'simulationRunGroup.delete',
    httpMethod: 'delete',
    httpPath: '/v1/simulation/run-group/{groupId}',
  },
  {
    clientCallName: 'client.simulationRunGroup.getByID',
    fullyQualifiedName: 'simulationRunGroup.getByID',
    httpMethod: 'get',
    httpPath: '/v1/simulation/run-group/{groupId}',
  },
  {
    clientCallName: 'client.simulationRunGroup.regenerateReport',
    fullyQualifiedName: 'simulationRunGroup.regenerateReport',
    httpMethod: 'post',
    httpPath: '/v1/simulation/run-group/{groupId}/report',
  },
  {
    clientCallName: 'client.simulationRunPlan.create',
    fullyQualifiedName: 'simulationRunPlan.create',
    httpMethod: 'post',
    httpPath: '/v1/simulation/plan',
  },
  {
    clientCallName: 'client.simulationRunPlan.update',
    fullyQualifiedName: 'simulationRunPlan.update',
    httpMethod: 'put',
    httpPath: '/v1/simulation/plan/{planId}',
  },
  {
    clientCallName: 'client.simulationRunPlan.list',
    fullyQualifiedName: 'simulationRunPlan.list',
    httpMethod: 'get',
    httpPath: '/v1/simulation/plan',
  },
  {
    clientCallName: 'client.simulationRunPlan.delete',
    fullyQualifiedName: 'simulationRunPlan.delete',
    httpMethod: 'delete',
    httpPath: '/v1/simulation/plan/{planId}',
  },
  {
    clientCallName: 'client.simulationRunPlan.getByID',
    fullyQualifiedName: 'simulationRunPlan.getByID',
    httpMethod: 'get',
    httpPath: '/v1/simulation/plan/{planId}',
  },
  {
    clientCallName: 'client.simulationRunPlanJob.list',
    fullyQualifiedName: 'simulationRunPlanJob.list',
    httpMethod: 'get',
    httpPath: '/v1/simulation/plan/jobs',
  },
  {
    clientCallName: 'client.simulationRunPlanJob.delete',
    fullyQualifiedName: 'simulationRunPlanJob.delete',
    httpMethod: 'delete',
    httpPath: '/v1/simulation/plan/job/{jobId}',
  },
  {
    clientCallName: 'client.simulationRunPlanJob.cancel',
    fullyQualifiedName: 'simulationRunPlanJob.cancel',
    httpMethod: 'post',
    httpPath: '/v1/simulation/plan/job/{jobId}/cancel',
  },
  {
    clientCallName: 'client.simulationRunPlanJob.createDebrief',
    fullyQualifiedName: 'simulationRunPlanJob.createDebrief',
    httpMethod: 'post',
    httpPath: '/v1/simulation/plan/job/{jobId}/debrief',
  },
  {
    clientCallName: 'client.simulationRunPlanJob.getByID',
    fullyQualifiedName: 'simulationRunPlanJob.getByID',
    httpMethod: 'get',
    httpPath: '/v1/simulation/plan/job/{jobId}',
  },
  {
    clientCallName: 'client.simulationRunPlanJob.getCost',
    fullyQualifiedName: 'simulationRunPlanJob.getCost',
    httpMethod: 'get',
    httpPath: '/v1/simulation/plan/job/{jobId}/cost',
  },
  {
    clientCallName: 'client.simulationRunPlanJob.getRescore',
    fullyQualifiedName: 'simulationRunPlanJob.getRescore',
    httpMethod: 'get',
    httpPath: '/v1/simulation/plan/job/{jobId}/rescore',
  },
  {
    clientCallName: 'client.simulationRunPlanJob.getResults',
    fullyQualifiedName: 'simulationRunPlanJob.getResults',
    httpMethod: 'get',
    httpPath: '/v1/simulation/plan/job/{jobId}/results',
  },
  {
    clientCallName: 'client.simulationRunPlanJob.rescore',
    fullyQualifiedName: 'simulationRunPlanJob.rescore',
    httpMethod: 'post',
    httpPath: '/v1/simulation/plan/job/{jobId}/rescore',
  },
  {
    clientCallName: 'client.simulationRunPlanJob.start',
    fullyQualifiedName: 'simulationRunPlanJob.start',
    httpMethod: 'post',
    httpPath: '/v1/simulation/plan/{planId}/job',
  },
  {
    clientCallName: 'client.simulationAutoOptimization.list',
    fullyQualifiedName: 'simulationAutoOptimization.list',
    httpMethod: 'get',
    httpPath: '/v1/simulation/auto-optimization',
  },
  {
    clientCallName: 'client.simulationAutoOptimization.cancel',
    fullyQualifiedName: 'simulationAutoOptimization.cancel',
    httpMethod: 'post',
    httpPath: '/v1/simulation/auto-optimization/{autoOptimizationId}/cancel',
  },
  {
    clientCallName: 'client.simulationAutoOptimization.getByID',
    fullyQualifiedName: 'simulationAutoOptimization.getByID',
    httpMethod: 'get',
    httpPath: '/v1/simulation/auto-optimization/{autoOptimizationId}',
  },
  {
    clientCallName: 'client.simulationAutoOptimization.start',
    fullyQualifiedName: 'simulationAutoOptimization.start',
    httpMethod: 'post',
    httpPath: '/v1/simulation/auto-optimization',
  },
  {
    clientCallName: 'client.simulationPersona.create',
    fullyQualifiedName: 'simulationPersona.create',
    httpMethod: 'post',
    httpPath: '/v1/persona',
  },
  {
    clientCallName: 'client.simulationPersona.update',
    fullyQualifiedName: 'simulationPersona.update',
    httpMethod: 'put',
    httpPath: '/v1/persona/{personaId}',
  },
  {
    clientCallName: 'client.simulationPersona.list',
    fullyQualifiedName: 'simulationPersona.list',
    httpMethod: 'get',
    httpPath: '/v1/persona',
  },
  {
    clientCallName: 'client.simulationPersona.getByID',
    fullyQualifiedName: 'simulationPersona.getByID',
    httpMethod: 'get',
    httpPath: '/v1/persona/{personaId}',
  },
  {
    clientCallName: 'client.customer.list',
    fullyQualifiedName: 'customer.list',
    httpMethod: 'get',
    httpPath: '/v1/customer',
  },
  {
    clientCallName: 'client.customer.delete',
    fullyQualifiedName: 'customer.delete',
    httpMethod: 'delete',
    httpPath: '/v1/customer/{customerProfileId}',
  },
  {
    clientCallName: 'client.customer.clearAttribute',
    fullyQualifiedName: 'customer.clearAttribute',
    httpMethod: 'delete',
    httpPath: '/v1/customer/{customerProfileId}/attributes/{key}',
  },
  {
    clientCallName: 'client.customer.createField',
    fullyQualifiedName: 'customer.createField',
    httpMethod: 'post',
    httpPath: '/v1/customer/fields',
  },
  {
    clientCallName: 'client.customer.deleteField',
    fullyQualifiedName: 'customer.deleteField',
    httpMethod: 'delete',
    httpPath: '/v1/customer/fields/{key}',
  },
  {
    clientCallName: 'client.customer.getByID',
    fullyQualifiedName: 'customer.getByID',
    httpMethod: 'get',
    httpPath: '/v1/customer/{customerProfileId}',
  },
  {
    clientCallName: 'client.customer.listConversations',
    fullyQualifiedName: 'customer.listConversations',
    httpMethod: 'get',
    httpPath: '/v1/customer/{customerProfileId}/conversations',
  },
  {
    clientCallName: 'client.customer.listFields',
    fullyQualifiedName: 'customer.listFields',
    httpMethod: 'get',
    httpPath: '/v1/customer/fields',
  },
  {
    clientCallName: 'client.customer.setAttribute',
    fullyQualifiedName: 'customer.setAttribute',
    httpMethod: 'put',
    httpPath: '/v1/customer/{customerProfileId}/attributes/{key}',
  },
  {
    clientCallName: 'client.customer.unlockAttribute',
    fullyQualifiedName: 'customer.unlockAttribute',
    httpMethod: 'post',
    httpPath: '/v1/customer/{customerProfileId}/attributes/{key}/unlock',
  },
  {
    clientCallName: 'client.customer.updateField',
    fullyQualifiedName: 'customer.updateField',
    httpMethod: 'patch',
    httpPath: '/v1/customer/fields/{key}',
  },
  {
    clientCallName: 'client.customer.updateNotes',
    fullyQualifiedName: 'customer.updateNotes',
    httpMethod: 'put',
    httpPath: '/v1/customer/{customerProfileId}/notes',
  },
  {
    clientCallName: 'client.simulationEnvironment.create',
    fullyQualifiedName: 'simulationEnvironment.create',
    httpMethod: 'post',
    httpPath: '/v1/simulation/environment',
  },
  {
    clientCallName: 'client.simulationEnvironment.update',
    fullyQualifiedName: 'simulationEnvironment.update',
    httpMethod: 'put',
    httpPath: '/v1/simulation/environment/{environmentId}',
  },
  {
    clientCallName: 'client.simulationEnvironment.list',
    fullyQualifiedName: 'simulationEnvironment.list',
    httpMethod: 'get',
    httpPath: '/v1/simulation/environment',
  },
  {
    clientCallName: 'client.simulationEnvironment.delete',
    fullyQualifiedName: 'simulationEnvironment.delete',
    httpMethod: 'delete',
    httpPath: '/v1/simulation/environment/{environmentId}',
  },
  {
    clientCallName: 'client.simulationEnvironment.getByID',
    fullyQualifiedName: 'simulationEnvironment.getByID',
    httpMethod: 'get',
    httpPath: '/v1/simulation/environment/{environmentId}',
  },
  {
    clientCallName: 'client.simulationTemplate.list',
    fullyQualifiedName: 'simulationTemplate.list',
    httpMethod: 'get',
    httpPath: '/v1/simulation/template',
  },
  {
    clientCallName: 'client.agentConfig.update',
    fullyQualifiedName: 'agentConfig.update',
    httpMethod: 'put',
    httpPath: '/v1/agent-config/{key}',
  },
  {
    clientCallName: 'client.agentConfig.list',
    fullyQualifiedName: 'agentConfig.list',
    httpMethod: 'get',
    httpPath: '/v1/agent-config',
  },
  {
    clientCallName: 'client.agentConfig.deleteStaging',
    fullyQualifiedName: 'agentConfig.deleteStaging',
    httpMethod: 'delete',
    httpPath: '/v1/agent-config/{key}/staging',
  },
  {
    clientCallName: 'client.agentConfig.getByID',
    fullyQualifiedName: 'agentConfig.getByID',
    httpMethod: 'get',
    httpPath: '/v1/agent-config/{key}',
  },
  {
    clientCallName: 'client.agentConfig.promote',
    fullyQualifiedName: 'agentConfig.promote',
    httpMethod: 'post',
    httpPath: '/v1/agent-config/{key}/promote',
  },
  {
    clientCallName: 'client.agentConfig.resolve',
    fullyQualifiedName: 'agentConfig.resolve',
    httpMethod: 'post',
    httpPath: '/v1/agent-config/{key}/resolve',
  },
  {
    clientCallName: 'client.autoimproveJob.create',
    fullyQualifiedName: 'autoimproveJob.create',
    httpMethod: 'post',
    httpPath: '/v1/autoimprove/job',
  },
  {
    clientCallName: 'client.autoimproveJob.list',
    fullyQualifiedName: 'autoimproveJob.list',
    httpMethod: 'get',
    httpPath: '/v1/autoimprove/job',
  },
  {
    clientCallName: 'client.autoimproveJob.answerQuestion',
    fullyQualifiedName: 'autoimproveJob.answerQuestion',
    httpMethod: 'post',
    httpPath: '/v1/autoimprove/job/{jobId}/answer',
  },
  {
    clientCallName: 'client.autoimproveJob.cancel',
    fullyQualifiedName: 'autoimproveJob.cancel',
    httpMethod: 'post',
    httpPath: '/v1/autoimprove/job/{jobId}/cancel',
  },
  {
    clientCallName: 'client.autoimproveJob.createPullRequest',
    fullyQualifiedName: 'autoimproveJob.createPullRequest',
    httpMethod: 'post',
    httpPath: '/v1/autoimprove/job/{jobId}/pull-request',
  },
  {
    clientCallName: 'client.autoimproveJob.dismiss',
    fullyQualifiedName: 'autoimproveJob.dismiss',
    httpMethod: 'post',
    httpPath: '/v1/autoimprove/job/{jobId}/dismiss',
  },
  {
    clientCallName: 'client.autoimproveJob.getByID',
    fullyQualifiedName: 'autoimproveJob.getByID',
    httpMethod: 'get',
    httpPath: '/v1/autoimprove/job/{jobId}',
  },
  {
    clientCallName: 'client.autoimproveJob.promote',
    fullyQualifiedName: 'autoimproveJob.promote',
    httpMethod: 'post',
    httpPath: '/v1/autoimprove/job/{jobId}/promote',
  },
  {
    clientCallName: 'client.autoimproveJob.rollback',
    fullyQualifiedName: 'autoimproveJob.rollback',
    httpMethod: 'post',
    httpPath: '/v1/autoimprove/job/{jobId}/rollback',
  },
  {
    clientCallName: 'client.autoimproveJob.sendGuidance',
    fullyQualifiedName: 'autoimproveJob.sendGuidance',
    httpMethod: 'post',
    httpPath: '/v1/autoimprove/job/{jobId}/guidance',
  },
  {
    clientCallName: 'client.modelMigration.create',
    fullyQualifiedName: 'modelMigration.create',
    httpMethod: 'post',
    httpPath: '/v1/model-migration',
  },
  {
    clientCallName: 'client.modelMigration.list',
    fullyQualifiedName: 'modelMigration.list',
    httpMethod: 'get',
    httpPath: '/v1/model-migration',
  },
  {
    clientCallName: 'client.modelMigration.answerQuestion',
    fullyQualifiedName: 'modelMigration.answerQuestion',
    httpMethod: 'post',
    httpPath: '/v1/model-migration/{migrationId}/question/{questionId}/answer',
  },
  {
    clientCallName: 'client.modelMigration.cancel',
    fullyQualifiedName: 'modelMigration.cancel',
    httpMethod: 'post',
    httpPath: '/v1/model-migration/{migrationId}/cancel',
  },
  {
    clientCallName: 'client.modelMigration.clearAnswer',
    fullyQualifiedName: 'modelMigration.clearAnswer',
    httpMethod: 'delete',
    httpPath: '/v1/model-migration/{migrationId}/question/{questionId}/answer',
  },
  {
    clientCallName: 'client.modelMigration.continueRun',
    fullyQualifiedName: 'modelMigration.continueRun',
    httpMethod: 'post',
    httpPath: '/v1/model-migration/{migrationId}/continue',
  },
  {
    clientCallName: 'client.modelMigration.estimate',
    fullyQualifiedName: 'modelMigration.estimate',
    httpMethod: 'post',
    httpPath: '/v1/model-migration/estimate',
  },
  {
    clientCallName: 'client.modelMigration.finish',
    fullyQualifiedName: 'modelMigration.finish',
    httpMethod: 'post',
    httpPath: '/v1/model-migration/{migrationId}/finish',
  },
  {
    clientCallName: 'client.modelMigration.getByID',
    fullyQualifiedName: 'modelMigration.getByID',
    httpMethod: 'get',
    httpPath: '/v1/model-migration/{migrationId}',
  },
  {
    clientCallName: 'client.modelMigration.getDownload',
    fullyQualifiedName: 'modelMigration.getDownload',
    httpMethod: 'get',
    httpPath: '/v1/model-migration/{migrationId}/download/{kind}',
  },
  {
    clientCallName: 'client.modelMigration.listModels',
    fullyQualifiedName: 'modelMigration.listModels',
    httpMethod: 'get',
    httpPath: '/v1/model-migration/models',
  },
  {
    clientCallName: 'client.modelMigration.updateSpendCap',
    fullyQualifiedName: 'modelMigration.updateSpendCap',
    httpMethod: 'put',
    httpPath: '/v1/model-migration/{migrationId}/spend-cap',
  },
  {
    clientCallName: 'client.modelMigrationReplaySet.create',
    fullyQualifiedName: 'modelMigrationReplaySet.create',
    httpMethod: 'post',
    httpPath: '/v1/model-migration/replay-set',
  },
  {
    clientCallName: 'client.modelMigrationReplaySet.list',
    fullyQualifiedName: 'modelMigrationReplaySet.list',
    httpMethod: 'get',
    httpPath: '/v1/model-migration/replay-set',
  },
  {
    clientCallName: 'client.modelMigrationReplaySet.getByID',
    fullyQualifiedName: 'modelMigrationReplaySet.getByID',
    httpMethod: 'get',
    httpPath: '/v1/model-migration/replay-set/{replaySetId}',
  },
  {
    clientCallName: 'client.modelMigrationReplaySet.submit',
    fullyQualifiedName: 'modelMigrationReplaySet.submit',
    httpMethod: 'post',
    httpPath: '/v1/model-migration/replay-set/{replaySetId}/submit',
  },
  {
    clientCallName: 'client.customerFlow.create',
    fullyQualifiedName: 'customerFlow.create',
    httpMethod: 'post',
    httpPath: '/v1/customer-flow',
  },
  {
    clientCallName: 'client.customerFlow.update',
    fullyQualifiedName: 'customerFlow.update',
    httpMethod: 'put',
    httpPath: '/v1/customer-flow/{flowId}',
  },
  {
    clientCallName: 'client.customerFlow.list',
    fullyQualifiedName: 'customerFlow.list',
    httpMethod: 'get',
    httpPath: '/v1/customer-flow',
  },
  {
    clientCallName: 'client.customerFlow.delete',
    fullyQualifiedName: 'customerFlow.delete',
    httpMethod: 'delete',
    httpPath: '/v1/customer-flow/{flowId}',
  },
  {
    clientCallName: 'client.customerFlow.duplicate',
    fullyQualifiedName: 'customerFlow.duplicate',
    httpMethod: 'post',
    httpPath: '/v1/customer-flow/{flowId}/duplicate',
  },
  {
    clientCallName: 'client.customerFlow.getByID',
    fullyQualifiedName: 'customerFlow.getByID',
    httpMethod: 'get',
    httpPath: '/v1/customer-flow/{flowId}',
  },
  {
    clientCallName: 'client.customerFlow.replaceGraph',
    fullyQualifiedName: 'customerFlow.replaceGraph',
    httpMethod: 'put',
    httpPath: '/v1/customer-flow/{flowId}/graph',
  },
  {
    clientCallName: 'client.customerFlow.updateHappyPath',
    fullyQualifiedName: 'customerFlow.updateHappyPath',
    httpMethod: 'put',
    httpPath: '/v1/customer-flow/{flowId}/happy-path',
  },
  {
    clientCallName: 'client.customerFlowFolder.create',
    fullyQualifiedName: 'customerFlowFolder.create',
    httpMethod: 'post',
    httpPath: '/v1/customer-flow/folder',
  },
  {
    clientCallName: 'client.customerFlowFolder.update',
    fullyQualifiedName: 'customerFlowFolder.update',
    httpMethod: 'put',
    httpPath: '/v1/customer-flow/folder/{folderId}',
  },
  {
    clientCallName: 'client.customerFlowFolder.list',
    fullyQualifiedName: 'customerFlowFolder.list',
    httpMethod: 'get',
    httpPath: '/v1/customer-flow/folder',
  },
  {
    clientCallName: 'client.customerFlowFolder.delete',
    fullyQualifiedName: 'customerFlowFolder.delete',
    httpMethod: 'delete',
    httpPath: '/v1/customer-flow/folder/{folderId}',
  },
  {
    clientCallName: 'client.customerFlowEdgeCase.update',
    fullyQualifiedName: 'customerFlowEdgeCase.update',
    httpMethod: 'put',
    httpPath: '/v1/customer-flow/{flowId}/edge-case/{edgeCaseId}',
  },
  {
    clientCallName: 'client.customerFlowEdgeCase.add',
    fullyQualifiedName: 'customerFlowEdgeCase.add',
    httpMethod: 'post',
    httpPath: '/v1/customer-flow/{flowId}/edge-case',
  },
  {
    clientCallName: 'client.customerFlowEdgeCase.promote',
    fullyQualifiedName: 'customerFlowEdgeCase.promote',
    httpMethod: 'post',
    httpPath: '/v1/customer-flow/{flowId}/edge-case/{edgeCaseId}/promote',
  },
  {
    clientCallName: 'client.customerFlowEdgeCase.remove',
    fullyQualifiedName: 'customerFlowEdgeCase.remove',
    httpMethod: 'delete',
    httpPath: '/v1/customer-flow/{flowId}/edge-case/{edgeCaseId}',
  },
  {
    clientCallName: 'client.agent.create',
    fullyQualifiedName: 'agent.create',
    httpMethod: 'post',
    httpPath: '/v1/agent',
  },
  {
    clientCallName: 'client.agent.update',
    fullyQualifiedName: 'agent.update',
    httpMethod: 'put',
    httpPath: '/v1/agent/{agentId}',
  },
  {
    clientCallName: 'client.agent.list',
    fullyQualifiedName: 'agent.list',
    httpMethod: 'get',
    httpPath: '/v1/agent',
  },
  {
    clientCallName: 'client.agent.delete',
    fullyQualifiedName: 'agent.delete',
    httpMethod: 'delete',
    httpPath: '/v1/agent/{agentId}',
  },
  {
    clientCallName: 'client.agent.getByID',
    fullyQualifiedName: 'agent.getByID',
    httpMethod: 'get',
    httpPath: '/v1/agent/{agentId}',
  },
  {
    clientCallName: 'client.agent.listOptions',
    fullyQualifiedName: 'agent.listOptions',
    httpMethod: 'get',
    httpPath: '/v1/agent/options',
  },
  {
    clientCallName: 'client.agentEndpoint.create',
    fullyQualifiedName: 'agentEndpoint.create',
    httpMethod: 'post',
    httpPath: '/v1/agent/endpoint',
  },
  {
    clientCallName: 'client.agentEndpoint.update',
    fullyQualifiedName: 'agentEndpoint.update',
    httpMethod: 'put',
    httpPath: '/v1/agent/endpoint/{endpointId}',
  },
  {
    clientCallName: 'client.agentEndpoint.list',
    fullyQualifiedName: 'agentEndpoint.list',
    httpMethod: 'get',
    httpPath: '/v1/agent/endpoint',
  },
  {
    clientCallName: 'client.agentEndpoint.delete',
    fullyQualifiedName: 'agentEndpoint.delete',
    httpMethod: 'delete',
    httpPath: '/v1/agent/endpoint/{endpointId}',
  },
  {
    clientCallName: 'client.agentEndpoint.getByID',
    fullyQualifiedName: 'agentEndpoint.getByID',
    httpMethod: 'get',
    httpPath: '/v1/agent/endpoint/{endpointId}',
  },
  {
    clientCallName: 'client.phoneNumber.create',
    fullyQualifiedName: 'phoneNumber.create',
    httpMethod: 'post',
    httpPath: '/v1/phone-number',
  },
  {
    clientCallName: 'client.phoneNumber.update',
    fullyQualifiedName: 'phoneNumber.update',
    httpMethod: 'put',
    httpPath: '/v1/phone-number/{phoneNumberId}',
  },
  {
    clientCallName: 'client.phoneNumber.list',
    fullyQualifiedName: 'phoneNumber.list',
    httpMethod: 'get',
    httpPath: '/v1/phone-number',
  },
  {
    clientCallName: 'client.phoneNumber.delete',
    fullyQualifiedName: 'phoneNumber.delete',
    httpMethod: 'delete',
    httpPath: '/v1/phone-number/{phoneNumberId}',
  },
  {
    clientCallName: 'client.phoneNumber.getAllowance',
    fullyQualifiedName: 'phoneNumber.getAllowance',
    httpMethod: 'get',
    httpPath: '/v1/phone-number/allowance',
  },
  {
    clientCallName: 'client.phoneNumber.listAvailable',
    fullyQualifiedName: 'phoneNumber.listAvailable',
    httpMethod: 'get',
    httpPath: '/v1/phone-number/available',
  },
  {
    clientCallName: 'client.phoneNumber.refreshVerification',
    fullyQualifiedName: 'phoneNumber.refreshVerification',
    httpMethod: 'post',
    httpPath: '/v1/phone-number/{phoneNumberId}/refresh-verification',
  },
  {
    clientCallName: 'client.phoneNumberEndUser.create',
    fullyQualifiedName: 'phoneNumberEndUser.create',
    httpMethod: 'post',
    httpPath: '/v1/phone-number/end-user',
  },
  {
    clientCallName: 'client.phoneNumberEndUser.createDocumentUpload',
    fullyQualifiedName: 'phoneNumberEndUser.createDocumentUpload',
    httpMethod: 'post',
    httpPath: '/v1/phone-number/end-user/document-upload',
  },
  {
    clientCallName: 'client.phoneNumberEndUser.get',
    fullyQualifiedName: 'phoneNumberEndUser.get',
    httpMethod: 'get',
    httpPath: '/v1/phone-number/end-user',
  },
  {
    clientCallName: 'client.agentPrompt.update',
    fullyQualifiedName: 'agentPrompt.update',
    httpMethod: 'put',
    httpPath: '/v1/agent/{agentId}/prompts',
  },
  {
    clientCallName: 'client.agentPrompt.list',
    fullyQualifiedName: 'agentPrompt.list',
    httpMethod: 'get',
    httpPath: '/v1/agent/{agentId}/prompts',
  },
  {
    clientCallName: 'client.agentPrompt.listVersions',
    fullyQualifiedName: 'agentPrompt.listVersions',
    httpMethod: 'get',
    httpPath: '/v1/agent/{agentId}/prompts/{promptId}/versions',
  },
  {
    clientCallName: 'client.agentDeviceToolList.update',
    fullyQualifiedName: 'agentDeviceToolList.update',
    httpMethod: 'put',
    httpPath: '/v1/agent/{agentId}/device-tool-list',
  },
  {
    clientCallName: 'client.agentDeviceToolList.delete',
    fullyQualifiedName: 'agentDeviceToolList.delete',
    httpMethod: 'delete',
    httpPath: '/v1/agent/{agentId}/device-tool-list',
  },
  {
    clientCallName: 'client.agentDeviceToolList.get',
    fullyQualifiedName: 'agentDeviceToolList.get',
    httpMethod: 'get',
    httpPath: '/v1/agent/{agentId}/device-tool-list',
  },
  {
    clientCallName: 'client.agentTimeline.get',
    fullyQualifiedName: 'agentTimeline.get',
    httpMethod: 'get',
    httpPath: '/v1/agent/{agentId}/timeline',
  },
  {
    clientCallName: 'client.agentAutoimproveSuite.get',
    fullyQualifiedName: 'agentAutoimproveSuite.get',
    httpMethod: 'get',
    httpPath: '/v1/agent/{agentId}/autoimprove-suite',
  },
  {
    clientCallName: 'client.agentVersion.list',
    fullyQualifiedName: 'agentVersion.list',
    httpMethod: 'get',
    httpPath: '/v1/agent/{agentId}/versions',
  },
  {
    clientCallName: 'client.agentVersion.getByID',
    fullyQualifiedName: 'agentVersion.getByID',
    httpMethod: 'get',
    httpPath: '/v1/agent/{agentId}/versions/{versionId}',
  },
  {
    clientCallName: 'client.agentVersion.rollback',
    fullyQualifiedName: 'agentVersion.rollback',
    httpMethod: 'post',
    httpPath: '/v1/agent/{agentId}/versions/{versionId}/rollback',
  },
  {
    clientCallName: 'client.agentDraft.create',
    fullyQualifiedName: 'agentDraft.create',
    httpMethod: 'post',
    httpPath: '/v1/agent/{agentId}/draft',
  },
  {
    clientCallName: 'client.agentDraft.update',
    fullyQualifiedName: 'agentDraft.update',
    httpMethod: 'put',
    httpPath: '/v1/agent/{agentId}/draft',
  },
  {
    clientCallName: 'client.agentDraft.delete',
    fullyQualifiedName: 'agentDraft.delete',
    httpMethod: 'delete',
    httpPath: '/v1/agent/{agentId}/draft',
  },
  {
    clientCallName: 'client.agentDraft.get',
    fullyQualifiedName: 'agentDraft.get',
    httpMethod: 'get',
    httpPath: '/v1/agent/{agentId}/draft',
  },
  {
    clientCallName: 'client.agentDraft.publish',
    fullyQualifiedName: 'agentDraft.publish',
    httpMethod: 'post',
    httpPath: '/v1/agent/{agentId}/draft/publish',
  },
  {
    clientCallName: 'client.agentConversation.create',
    fullyQualifiedName: 'agentConversation.create',
    httpMethod: 'post',
    httpPath: '/v1/agent/{agentId}/conversations',
  },
  {
    clientCallName: 'client.tool.create',
    fullyQualifiedName: 'tool.create',
    httpMethod: 'post',
    httpPath: '/v1/tool',
  },
  {
    clientCallName: 'client.tool.update',
    fullyQualifiedName: 'tool.update',
    httpMethod: 'put',
    httpPath: '/v1/tool/{toolId}',
  },
  {
    clientCallName: 'client.tool.list',
    fullyQualifiedName: 'tool.list',
    httpMethod: 'get',
    httpPath: '/v1/tool',
  },
  {
    clientCallName: 'client.tool.delete',
    fullyQualifiedName: 'tool.delete',
    httpMethod: 'delete',
    httpPath: '/v1/tool/{toolId}',
  },
  {
    clientCallName: 'client.tool.getByID',
    fullyQualifiedName: 'tool.getByID',
    httpMethod: 'get',
    httpPath: '/v1/tool/{toolId}',
  },
  {
    clientCallName: 'client.httpRequestDefinition.create',
    fullyQualifiedName: 'httpRequestDefinition.create',
    httpMethod: 'post',
    httpPath: '/v1/http-request-definition',
  },
  {
    clientCallName: 'client.httpRequestDefinition.update',
    fullyQualifiedName: 'httpRequestDefinition.update',
    httpMethod: 'put',
    httpPath: '/v1/http-request-definition/{definitionId}',
  },
  {
    clientCallName: 'client.httpRequestDefinition.list',
    fullyQualifiedName: 'httpRequestDefinition.list',
    httpMethod: 'get',
    httpPath: '/v1/http-request-definition',
  },
  {
    clientCallName: 'client.httpRequestDefinition.getByID',
    fullyQualifiedName: 'httpRequestDefinition.getByID',
    httpMethod: 'get',
    httpPath: '/v1/http-request-definition/{definitionId}',
  },
  {
    clientCallName: 'client.knowledgeBase.create',
    fullyQualifiedName: 'knowledgeBase.create',
    httpMethod: 'post',
    httpPath: '/v1/knowledge-base',
  },
  {
    clientCallName: 'client.knowledgeBase.update',
    fullyQualifiedName: 'knowledgeBase.update',
    httpMethod: 'put',
    httpPath: '/v1/knowledge-base/{id}',
  },
  {
    clientCallName: 'client.knowledgeBase.list',
    fullyQualifiedName: 'knowledgeBase.list',
    httpMethod: 'get',
    httpPath: '/v1/knowledge-base',
  },
  {
    clientCallName: 'client.knowledgeBase.delete',
    fullyQualifiedName: 'knowledgeBase.delete',
    httpMethod: 'delete',
    httpPath: '/v1/knowledge-base/{id}',
  },
  {
    clientCallName: 'client.knowledgeBase.getByID',
    fullyQualifiedName: 'knowledgeBase.getByID',
    httpMethod: 'get',
    httpPath: '/v1/knowledge-base/{id}',
  },
  {
    clientCallName: 'client.calendarConnection.create',
    fullyQualifiedName: 'calendarConnection.create',
    httpMethod: 'post',
    httpPath: '/v1/connections/calendar',
  },
  {
    clientCallName: 'client.calendarConnection.update',
    fullyQualifiedName: 'calendarConnection.update',
    httpMethod: 'patch',
    httpPath: '/v1/connections/calendar/{connectionId}',
  },
  {
    clientCallName: 'client.calendarConnection.list',
    fullyQualifiedName: 'calendarConnection.list',
    httpMethod: 'get',
    httpPath: '/v1/connections/calendar',
  },
  {
    clientCallName: 'client.calendarConnection.delete',
    fullyQualifiedName: 'calendarConnection.delete',
    httpMethod: 'delete',
    httpPath: '/v1/connections/calendar/{connectionId}',
  },
  {
    clientCallName: 'client.calendarConnection.check',
    fullyQualifiedName: 'calendarConnection.check',
    httpMethod: 'post',
    httpPath: '/v1/connections/calendar/{connectionId}/check',
  },
  {
    clientCallName: 'client.calendarConnection.createTarget',
    fullyQualifiedName: 'calendarConnection.createTarget',
    httpMethod: 'post',
    httpPath: '/v1/connections/calendar/{connectionId}/targets',
  },
  {
    clientCallName: 'client.calendarConnection.deleteTarget',
    fullyQualifiedName: 'calendarConnection.deleteTarget',
    httpMethod: 'delete',
    httpPath: '/v1/connections/calendar/{connectionId}/targets/{targetId}',
  },
  {
    clientCallName: 'client.calendarConnection.getByID',
    fullyQualifiedName: 'calendarConnection.getByID',
    httpMethod: 'get',
    httpPath: '/v1/connections/calendar/{connectionId}',
  },
  {
    clientCallName: 'client.calendarConnection.getTarget',
    fullyQualifiedName: 'calendarConnection.getTarget',
    httpMethod: 'get',
    httpPath: '/v1/connections/calendar/{connectionId}/targets/{targetId}',
  },
  {
    clientCallName: 'client.calendarConnection.listCalendars',
    fullyQualifiedName: 'calendarConnection.listCalendars',
    httpMethod: 'get',
    httpPath: '/v1/connections/calendar/{connectionId}/calendars',
  },
  {
    clientCallName: 'client.calendarConnection.listTargets',
    fullyQualifiedName: 'calendarConnection.listTargets',
    httpMethod: 'get',
    httpPath: '/v1/connections/calendar/{connectionId}/targets',
  },
  {
    clientCallName: 'client.calendarConnection.startCalendlyOauth',
    fullyQualifiedName: 'calendarConnection.startCalendlyOauth',
    httpMethod: 'post',
    httpPath: '/v1/connections/calendar/calendly/authorize-url',
  },
  {
    clientCallName: 'client.calendarConnection.startGoogleOauth',
    fullyQualifiedName: 'calendarConnection.startGoogleOauth',
    httpMethod: 'post',
    httpPath: '/v1/connections/calendar/google/authorize-url',
  },
  {
    clientCallName: 'client.calendarConnection.updateTarget',
    fullyQualifiedName: 'calendarConnection.updateTarget',
    httpMethod: 'put',
    httpPath: '/v1/connections/calendar/{connectionId}/targets/{targetId}',
  },
  {
    clientCallName: 'client.mcpServer.create',
    fullyQualifiedName: 'mcpServer.create',
    httpMethod: 'post',
    httpPath: '/v1/connections/mcp-server',
  },
  {
    clientCallName: 'client.mcpServer.update',
    fullyQualifiedName: 'mcpServer.update',
    httpMethod: 'patch',
    httpPath: '/v1/connections/mcp-server/{serverId}',
  },
  {
    clientCallName: 'client.mcpServer.list',
    fullyQualifiedName: 'mcpServer.list',
    httpMethod: 'get',
    httpPath: '/v1/connections/mcp-server',
  },
  {
    clientCallName: 'client.mcpServer.delete',
    fullyQualifiedName: 'mcpServer.delete',
    httpMethod: 'delete',
    httpPath: '/v1/connections/mcp-server/{serverId}',
  },
  {
    clientCallName: 'client.mcpServer.discover',
    fullyQualifiedName: 'mcpServer.discover',
    httpMethod: 'post',
    httpPath: '/v1/connections/mcp-server/discover',
  },
  {
    clientCallName: 'client.mcpServer.getByID',
    fullyQualifiedName: 'mcpServer.getByID',
    httpMethod: 'get',
    httpPath: '/v1/connections/mcp-server/{serverId}',
  },
  {
    clientCallName: 'client.mcpServer.refresh',
    fullyQualifiedName: 'mcpServer.refresh',
    httpMethod: 'post',
    httpPath: '/v1/connections/mcp-server/{serverId}/refresh',
  },
  {
    clientCallName: 'client.agentConnection.create',
    fullyQualifiedName: 'agentConnection.create',
    httpMethod: 'post',
    httpPath: '/v1/connections/agent',
  },
  {
    clientCallName: 'client.agentConnection.update',
    fullyQualifiedName: 'agentConnection.update',
    httpMethod: 'patch',
    httpPath: '/v1/connections/agent/{connectionId}',
  },
  {
    clientCallName: 'client.agentConnection.list',
    fullyQualifiedName: 'agentConnection.list',
    httpMethod: 'get',
    httpPath: '/v1/connections/agent',
  },
  {
    clientCallName: 'client.agentConnection.delete',
    fullyQualifiedName: 'agentConnection.delete',
    httpMethod: 'delete',
    httpPath: '/v1/connections/agent/{connectionId}',
  },
  {
    clientCallName: 'client.agentConnection.cancelBackfill',
    fullyQualifiedName: 'agentConnection.cancelBackfill',
    httpMethod: 'post',
    httpPath: '/v1/connections/agent/{connectionId}/backfills/{backfillId}/cancel',
  },
  {
    clientCallName: 'client.agentConnection.createBackfill',
    fullyQualifiedName: 'agentConnection.createBackfill',
    httpMethod: 'post',
    httpPath: '/v1/connections/agent/{connectionId}/backfills',
  },
  {
    clientCallName: 'client.agentConnection.discover',
    fullyQualifiedName: 'agentConnection.discover',
    httpMethod: 'post',
    httpPath: '/v1/connections/agent/discover',
  },
  {
    clientCallName: 'client.agentConnection.getByID',
    fullyQualifiedName: 'agentConnection.getByID',
    httpMethod: 'get',
    httpPath: '/v1/connections/agent/{connectionId}',
  },
  {
    clientCallName: 'client.agentConnection.listBackfills',
    fullyQualifiedName: 'agentConnection.listBackfills',
    httpMethod: 'get',
    httpPath: '/v1/connections/agent/{connectionId}/backfills',
  },
  {
    clientCallName: 'client.agentConnection.listProviders',
    fullyQualifiedName: 'agentConnection.listProviders',
    httpMethod: 'get',
    httpPath: '/v1/connections/agent/providers',
  },
  {
    clientCallName: 'client.webhook.create',
    fullyQualifiedName: 'webhook.create',
    httpMethod: 'post',
    httpPath: '/v1/webhook',
  },
  {
    clientCallName: 'client.webhook.list',
    fullyQualifiedName: 'webhook.list',
    httpMethod: 'get',
    httpPath: '/v1/webhook',
  },
  {
    clientCallName: 'client.webhook.delete',
    fullyQualifiedName: 'webhook.delete',
    httpMethod: 'delete',
    httpPath: '/v1/webhook/{webhookId}',
  },
  {
    clientCallName: 'client.webhook.getByID',
    fullyQualifiedName: 'webhook.getByID',
    httpMethod: 'get',
    httpPath: '/v1/webhook/{webhookId}',
  },
  {
    clientCallName: 'client.benchmark.getLeaderboard',
    fullyQualifiedName: 'benchmark.getLeaderboard',
    httpMethod: 'get',
    httpPath: '/v1/benchmark/leaderboard',
  },
  {
    clientCallName: 'client.benchmark.getTarget',
    fullyQualifiedName: 'benchmark.getTarget',
    httpMethod: 'get',
    httpPath: '/v1/benchmark/target/{targetKey}',
  },
  {
    clientCallName: 'client.benchmark.listMetrics',
    fullyQualifiedName: 'benchmark.listMetrics',
    httpMethod: 'get',
    httpPath: '/v1/benchmark/metric',
  },
  {
    clientCallName: 'client.benchmark.listSuites',
    fullyQualifiedName: 'benchmark.listSuites',
    httpMethod: 'get',
    httpPath: '/v1/benchmark/suite',
  },
  {
    clientCallName: 'client.benchmark.listTargetHistory',
    fullyQualifiedName: 'benchmark.listTargetHistory',
    httpMethod: 'get',
    httpPath: '/v1/benchmark/target/{targetKey}/history',
  },
  {
    clientCallName: 'client.benchmark.listTargetScoreSamples',
    fullyQualifiedName: 'benchmark.listTargetScoreSamples',
    httpMethod: 'get',
    httpPath: '/v1/benchmark/target/{targetKey}/score-sample',
  },
  {
    clientCallName: 'client.config.apply',
    fullyQualifiedName: 'config.apply',
    httpMethod: 'post',
    httpPath: '/v1/config/apply',
  },
  {
    clientCallName: 'client.config.diff',
    fullyQualifiedName: 'config.diff',
    httpMethod: 'post',
    httpPath: '/v1/config/diff',
  },
];

function allowedMethodsForCodeTool(options: McpOptions | undefined): SdkMethod[] | undefined {
  if (!options) {
    return undefined;
  }

  let allowedMethods: SdkMethod[];

  if (options.codeAllowHttpGets || options.codeAllowedMethods) {
    // Start with nothing allowed and then add into it from options
    let allowedMethodsSet = new Set<SdkMethod>();

    if (options.codeAllowHttpGets) {
      // Add all methods that map to an HTTP GET
      sdkMethods
        .filter((method) => method.httpMethod === 'get')
        .forEach((method) => allowedMethodsSet.add(method));
    }

    if (options.codeAllowedMethods) {
      // Add all methods that match any of the allowed regexps
      const allowedRegexps = options.codeAllowedMethods.map((pattern) => {
        try {
          return new RegExp(pattern);
        } catch (e) {
          throw new Error(
            `Invalid regex pattern for allowed method: "${pattern}": ${e instanceof Error ? e.message : e}`,
          );
        }
      });

      sdkMethods
        .filter((method) => allowedRegexps.some((regexp) => regexp.test(method.fullyQualifiedName)))
        .forEach((method) => allowedMethodsSet.add(method));
    }

    allowedMethods = Array.from(allowedMethodsSet);
  } else {
    // Start with everything allowed
    allowedMethods = [...sdkMethods];
  }

  if (options.codeBlockedMethods) {
    // Filter down based on blocked regexps
    const blockedRegexps = options.codeBlockedMethods.map((pattern) => {
      try {
        return new RegExp(pattern);
      } catch (e) {
        throw new Error(
          `Invalid regex pattern for blocked method: "${pattern}": ${e instanceof Error ? e.message : e}`,
        );
      }
    });

    allowedMethods = allowedMethods.filter(
      (method) => !blockedRegexps.some((regexp) => regexp.test(method.fullyQualifiedName)),
    );
  }

  return allowedMethods;
}

export function blockedMethodsForCodeTool(options: McpOptions | undefined): SdkMethod[] | undefined {
  const allowedMethods = allowedMethodsForCodeTool(options);
  if (!allowedMethods) {
    return undefined;
  }

  const allowedSet = new Set(allowedMethods.map((method) => method.fullyQualifiedName));

  // Return any methods that are not explicitly allowed
  return sdkMethods.filter((method) => !allowedSet.has(method.fullyQualifiedName));
}
