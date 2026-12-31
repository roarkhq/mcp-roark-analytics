// File generated from our OpenAPI spec by Stainless. See CONTRIBUTING.md for details.

import path from 'node:path';
import util from 'node:util';
import Fuse from 'fuse.js';
import ts from 'typescript';
import { WorkerOutput } from './code-tool-types';
import { Roark, ClientOptions } from '@roarkanalytics/sdk';

async function tseval(code: string) {
  return import('data:application/typescript;charset=utf-8;base64,' + Buffer.from(code).toString('base64'));
}

function getRunFunctionSource(code: string): {
  type: 'declaration' | 'expression';
  client: string | undefined;
  code: string;
} | null {
  const sourceFile = ts.createSourceFile('code.ts', code, ts.ScriptTarget.Latest, true);
  const printer = ts.createPrinter();

  for (const statement of sourceFile.statements) {
    // Check for top-level function declarations
    if (ts.isFunctionDeclaration(statement)) {
      if (statement.name?.text === 'run') {
        return {
          type: 'declaration',
          client: statement.parameters[0]?.name.getText(),
          code: printer.printNode(ts.EmitHint.Unspecified, statement.body!, sourceFile),
        };
      }
    }

    // Check for variable declarations: const run = () => {} or const run = function() {}
    if (ts.isVariableStatement(statement)) {
      for (const declaration of statement.declarationList.declarations) {
        if (
          ts.isIdentifier(declaration.name) &&
          declaration.name.text === 'run' &&
          // Check if it's initialized with a function
          declaration.initializer &&
          (ts.isFunctionExpression(declaration.initializer) || ts.isArrowFunction(declaration.initializer))
        ) {
          return {
            type: 'expression',
            client: declaration.initializer.parameters[0]?.name.getText(),
            code: printer.printNode(ts.EmitHint.Unspecified, declaration.initializer, sourceFile),
          };
        }
      }
    }
  }

  return null;
}

function getTSDiagnostics(code: string): string[] {
  const functionSource = getRunFunctionSource(code)!;
  const codeWithImport = [
    'import { Roark } from "@roarkanalytics/sdk";',
    functionSource.type === 'declaration' ?
      `async function run(${functionSource.client}: Roark)`
    : `const run: (${functionSource.client}: Roark) => Promise<unknown> =`,
    functionSource.code,
  ].join('\n');
  const sourcePath = path.resolve('code.ts');
  const ast = ts.createSourceFile(sourcePath, codeWithImport, ts.ScriptTarget.Latest, true);
  const options = ts.getDefaultCompilerOptions();
  options.target = ts.ScriptTarget.Latest;
  options.module = ts.ModuleKind.NodeNext;
  options.moduleResolution = ts.ModuleResolutionKind.NodeNext;
  const host = ts.createCompilerHost(options, true);
  const newHost: typeof host = {
    ...host,
    getSourceFile: (...args) => {
      if (path.resolve(args[0]) === sourcePath) {
        return ast;
      }
      return host.getSourceFile(...args);
    },
    readFile: (...args) => {
      if (path.resolve(args[0]) === sourcePath) {
        return codeWithImport;
      }
      return host.readFile(...args);
    },
    fileExists: (...args) => {
      if (path.resolve(args[0]) === sourcePath) {
        return true;
      }
      return host.fileExists(...args);
    },
  };
  const program = ts.createProgram({
    options,
    rootNames: [sourcePath],
    host: newHost,
  });
  const diagnostics = ts.getPreEmitDiagnostics(program, ast);
  return diagnostics.map((d) => {
    const message = ts.flattenDiagnosticMessageText(d.messageText, '\n');
    if (!d.file || !d.start) return `- ${message}`;
    const { line: lineNumber } = ts.getLineAndCharacterOfPosition(d.file, d.start);
    const line = codeWithImport.split('\n').at(lineNumber)?.trim();
    return line ? `- ${message}\n    ${line}` : `- ${message}`;
  });
}

const fuse = new Fuse(
  [
    'client.health.get',
    'client.me.createAPIKey',
    'client.me.get',
    'client.me.listAPIKeys',
    'client.me.revokeAPIKey',
    'client.project.list',
    'client.usage.get',
    'client.conversation.getByID',
    'client.call.appendToolInvocations',
    'client.call.batchDelete',
    'client.call.create',
    'client.call.delete',
    'client.call.getByID',
    'client.call.getCost',
    'client.call.getTranscript',
    'client.call.list',
    'client.call.listMetrics',
    'client.call.listSentimentRuns',
    'client.call.updateProperties',
    'client.analytics.getSchema',
    'client.analytics.query',
    'client.dashboard.create',
    'client.dashboard.createWidget',
    'client.dashboard.delete',
    'client.dashboard.deleteWidget',
    'client.dashboard.getByID',
    'client.dashboard.getData',
    'client.dashboard.getWidgetData',
    'client.dashboard.list',
    'client.dashboard.update',
    'client.dashboard.updateWidget',
    'client.liveReport.create',
    'client.liveReport.delete',
    'client.liveReport.getByID',
    'client.liveReport.getDocument',
    'client.liveReport.list',
    'client.liveReport.listDocuments',
    'client.liveReport.run',
    'client.liveReport.update',
    'client.metric.createDefinition',
    'client.metric.createPronunciationList',
    'client.metric.deletePronunciationList',
    'client.metric.getPronunciationList',
    'client.metric.listDefinitions',
    'client.metric.listPronunciationLists',
    'client.metric.replacePronunciationListEntries',
    'client.metric.updateDefinition',
    'client.metric.updatePronunciationList',
    'client.metricPolicy.create',
    'client.metricPolicy.delete',
    'client.metricPolicy.getByID',
    'client.metricPolicy.list',
    'client.metricPolicy.update',
    'client.voiceCompliance.get',
    'client.voiceCompliance.update',
    'client.metricCollectionJob.cancel',
    'client.metricCollectionJob.create',
    'client.metricCollectionJob.estimate',
    'client.metricCollectionJob.getByID',
    'client.metricCollectionJob.list',
    'client.metricVariant.create',
    'client.metricVariant.delete',
    'client.metricVariant.getByID',
    'client.metricVariant.list',
    'client.metricVariant.update',
    'client.simulation.answerResourceGeneration',
    'client.simulation.cancelResourceGeneration',
    'client.simulation.generateResources',
    'client.simulation.getResourceGeneration',
    'client.simulation.guideResourceGeneration',
    'client.simulation.listResourceGenerations',
    'client.simulation.mockTool',
    'client.simulation.run',
    'client.simulationJob.getByID',
    'client.simulationJob.lookup',
    'client.simulationJobToolMock.list',
    'client.simulationAudioClip.list',
    'client.simulationPhoneNumber.list',
    'client.simulationToolFixture.create',
    'client.simulationToolFixture.delete',
    'client.simulationToolFixture.list',
    'client.simulationToolFixture.update',
    'client.simulationGroup.create',
    'client.simulationGroup.delete',
    'client.simulationGroup.getByID',
    'client.simulationGroup.list',
    'client.simulationGroup.run',
    'client.simulationGroup.update',
    'client.simulationRunGroup.create',
    'client.simulationRunGroup.delete',
    'client.simulationRunGroup.getByID',
    'client.simulationRunGroup.list',
    'client.simulationRunGroup.regenerateReport',
    'client.simulationRunPlan.create',
    'client.simulationRunPlan.delete',
    'client.simulationRunPlan.getByID',
    'client.simulationRunPlan.list',
    'client.simulationRunPlan.update',
    'client.simulationRunPlanJob.cancel',
    'client.simulationRunPlanJob.createDebrief',
    'client.simulationRunPlanJob.delete',
    'client.simulationRunPlanJob.getByID',
    'client.simulationRunPlanJob.getCost',
    'client.simulationRunPlanJob.getRescore',
    'client.simulationRunPlanJob.getResults',
    'client.simulationRunPlanJob.list',
    'client.simulationRunPlanJob.rescore',
    'client.simulationRunPlanJob.start',
    'client.simulationAutoOptimization.cancel',
    'client.simulationAutoOptimization.getByID',
    'client.simulationAutoOptimization.list',
    'client.simulationAutoOptimization.start',
    'client.simulationPersona.create',
    'client.simulationPersona.getByID',
    'client.simulationPersona.list',
    'client.simulationPersona.update',
    'client.customer.clearAttribute',
    'client.customer.createField',
    'client.customer.delete',
    'client.customer.deleteField',
    'client.customer.getByID',
    'client.customer.list',
    'client.customer.listConversations',
    'client.customer.listFields',
    'client.customer.setAttribute',
    'client.customer.unlockAttribute',
    'client.customer.updateField',
    'client.customer.updateNotes',
    'client.simulationEnvironment.create',
    'client.simulationEnvironment.delete',
    'client.simulationEnvironment.getByID',
    'client.simulationEnvironment.list',
    'client.simulationEnvironment.update',
    'client.simulationTemplate.list',
    'client.agentConfig.deleteStaging',
    'client.agentConfig.getByID',
    'client.agentConfig.list',
    'client.agentConfig.promote',
    'client.agentConfig.resolve',
    'client.agentConfig.update',
    'client.autoimproveJob.answerQuestion',
    'client.autoimproveJob.cancel',
    'client.autoimproveJob.create',
    'client.autoimproveJob.createPullRequest',
    'client.autoimproveJob.dismiss',
    'client.autoimproveJob.getByID',
    'client.autoimproveJob.list',
    'client.autoimproveJob.promote',
    'client.autoimproveJob.rollback',
    'client.autoimproveJob.sendGuidance',
    'client.modelMigration.answerQuestion',
    'client.modelMigration.cancel',
    'client.modelMigration.clearAnswer',
    'client.modelMigration.continueRun',
    'client.modelMigration.create',
    'client.modelMigration.estimate',
    'client.modelMigration.finish',
    'client.modelMigration.getByID',
    'client.modelMigration.getDownload',
    'client.modelMigration.list',
    'client.modelMigration.listModels',
    'client.modelMigration.updateSpendCap',
    'client.modelMigrationReplaySet.create',
    'client.modelMigrationReplaySet.getByID',
    'client.modelMigrationReplaySet.list',
    'client.modelMigrationReplaySet.submit',
    'client.customerFlow.create',
    'client.customerFlow.delete',
    'client.customerFlow.duplicate',
    'client.customerFlow.getByID',
    'client.customerFlow.list',
    'client.customerFlow.replaceGraph',
    'client.customerFlow.update',
    'client.customerFlow.updateHappyPath',
    'client.customerFlowFolder.create',
    'client.customerFlowFolder.delete',
    'client.customerFlowFolder.list',
    'client.customerFlowFolder.update',
    'client.customerFlowEdgeCase.add',
    'client.customerFlowEdgeCase.promote',
    'client.customerFlowEdgeCase.remove',
    'client.customerFlowEdgeCase.update',
    'client.agent.create',
    'client.agent.delete',
    'client.agent.getByID',
    'client.agent.list',
    'client.agent.listOptions',
    'client.agent.update',
    'client.agentEndpoint.create',
    'client.agentEndpoint.delete',
    'client.agentEndpoint.getByID',
    'client.agentEndpoint.list',
    'client.agentEndpoint.update',
    'client.phoneNumber.create',
    'client.phoneNumber.delete',
    'client.phoneNumber.getAllowance',
    'client.phoneNumber.list',
    'client.phoneNumber.listAvailable',
    'client.phoneNumber.refreshVerification',
    'client.phoneNumber.update',
    'client.phoneNumberEndUser.create',
    'client.phoneNumberEndUser.createDocumentUpload',
    'client.phoneNumberEndUser.get',
    'client.agentPrompt.list',
    'client.agentPrompt.listVersions',
    'client.agentPrompt.update',
    'client.agentDeviceToolList.delete',
    'client.agentDeviceToolList.get',
    'client.agentDeviceToolList.update',
    'client.agentTimeline.get',
    'client.agentAutoimproveSuite.get',
    'client.agentVersion.getByID',
    'client.agentVersion.list',
    'client.agentVersion.rollback',
    'client.agentDraft.create',
    'client.agentDraft.delete',
    'client.agentDraft.get',
    'client.agentDraft.publish',
    'client.agentDraft.update',
    'client.agentConversation.create',
    'client.tool.create',
    'client.tool.delete',
    'client.tool.getByID',
    'client.tool.list',
    'client.tool.update',
    'client.httpRequestDefinition.create',
    'client.httpRequestDefinition.getByID',
    'client.httpRequestDefinition.list',
    'client.httpRequestDefinition.update',
    'client.knowledgeBase.create',
    'client.knowledgeBase.delete',
    'client.knowledgeBase.getByID',
    'client.knowledgeBase.list',
    'client.knowledgeBase.update',
    'client.calendarConnection.check',
    'client.calendarConnection.create',
    'client.calendarConnection.createTarget',
    'client.calendarConnection.delete',
    'client.calendarConnection.deleteTarget',
    'client.calendarConnection.getByID',
    'client.calendarConnection.getTarget',
    'client.calendarConnection.list',
    'client.calendarConnection.listCalendars',
    'client.calendarConnection.listTargets',
    'client.calendarConnection.startCalendlyOauth',
    'client.calendarConnection.startGoogleOauth',
    'client.calendarConnection.update',
    'client.calendarConnection.updateTarget',
    'client.mcpServer.create',
    'client.mcpServer.delete',
    'client.mcpServer.discover',
    'client.mcpServer.getByID',
    'client.mcpServer.list',
    'client.mcpServer.refresh',
    'client.mcpServer.update',
    'client.agentConnection.cancelBackfill',
    'client.agentConnection.create',
    'client.agentConnection.createBackfill',
    'client.agentConnection.delete',
    'client.agentConnection.discover',
    'client.agentConnection.getByID',
    'client.agentConnection.list',
    'client.agentConnection.listBackfills',
    'client.agentConnection.listProviders',
    'client.agentConnection.update',
    'client.webhook.create',
    'client.webhook.delete',
    'client.webhook.getByID',
    'client.webhook.list',
    'client.benchmark.getLeaderboard',
    'client.benchmark.getTarget',
    'client.benchmark.listMetrics',
    'client.benchmark.listSuites',
    'client.benchmark.listTargetHistory',
    'client.benchmark.listTargetScoreSamples',
    'client.config.apply',
    'client.config.diff',
  ],
  { threshold: 1, shouldSort: true },
);

function getMethodSuggestions(fullyQualifiedMethodName: string): string[] {
  return fuse
    .search(fullyQualifiedMethodName)
    .map(({ item }) => item)
    .slice(0, 5);
}

const proxyToObj = new WeakMap<any, any>();
const objToProxy = new WeakMap<any, any>();

type ClientProxyConfig = {
  path: string[];
  isBelievedBad?: boolean;
};

function makeSdkProxy<T extends object>(obj: T, { path, isBelievedBad = false }: ClientProxyConfig): T {
  let proxy: T = objToProxy.get(obj);

  if (!proxy) {
    proxy = new Proxy(obj, {
      get(target, prop, receiver) {
        const propPath = [...path, String(prop)];
        const value = Reflect.get(target, prop, receiver);

        if (isBelievedBad || (!(prop in target) && value === undefined)) {
          // If we're accessing a path that doesn't exist, it will probably eventually error.
          // Let's proxy it and mark it bad so that we can control the error message.
          // We proxy an empty class so that an invocation or construction attempt is possible.
          return makeSdkProxy(class {}, { path: propPath, isBelievedBad: true });
        }

        if (value !== null && (typeof value === 'object' || typeof value === 'function')) {
          return makeSdkProxy(value, { path: propPath, isBelievedBad });
        }

        return value;
      },

      apply(target, thisArg, args) {
        if (isBelievedBad || typeof target !== 'function') {
          const fullyQualifiedMethodName = path.join('.');
          const suggestions = getMethodSuggestions(fullyQualifiedMethodName);
          throw new Error(
            `${fullyQualifiedMethodName} is not a function. Did you mean: ${suggestions.join(', ')}`,
          );
        }

        return Reflect.apply(target, proxyToObj.get(thisArg) ?? thisArg, args);
      },

      construct(target, args, newTarget) {
        if (isBelievedBad || typeof target !== 'function') {
          const fullyQualifiedMethodName = path.join('.');
          const suggestions = getMethodSuggestions(fullyQualifiedMethodName);
          throw new Error(
            `${fullyQualifiedMethodName} is not a constructor. Did you mean: ${suggestions.join(', ')}`,
          );
        }

        return Reflect.construct(target, args, newTarget);
      },
    });

    objToProxy.set(obj, proxy);
    proxyToObj.set(proxy, obj);
  }

  return proxy;
}

function parseError(code: string, error: unknown): string | undefined {
  if (!(error instanceof Error)) return;
  const cause = error.cause instanceof Error ? `: ${error.cause.message}` : '';
  const message = error.name ? `${error.name}: ${error.message}${cause}` : `${error.message}${cause}`;
  try {
    // Deno uses V8; the first "<anonymous>:LINE:COLUMN" is the top of stack.
    const lineNumber = error.stack?.match(/<anonymous>:([0-9]+):[0-9]+/)?.[1];
    // -1 for the zero-based indexing
    const line =
      lineNumber &&
      code
        .split('\n')
        .at(parseInt(lineNumber, 10) - 1)
        ?.trim();
    return line ? `${message}\n  at line ${lineNumber}\n    ${line}` : message;
  } catch {
    return message;
  }
}

const fetch = async (req: Request): Promise<Response> => {
  const { opts, code } = (await req.json()) as { opts: ClientOptions; code: string };

  const runFunctionSource = code ? getRunFunctionSource(code) : null;
  if (!runFunctionSource) {
    const message =
      code ?
        'The code is missing a top-level `run` function.'
      : 'The code argument is missing. Provide one containing a top-level `run` function.';
    return Response.json(
      {
        is_error: true,
        result: `${message} Write code within this template:\n\n\`\`\`\nasync function run(client) {\n  // Fill this out\n}\n\`\`\``,
        log_lines: [],
        err_lines: [],
      } satisfies WorkerOutput,
      { status: 400, statusText: 'Code execution error' },
    );
  }

  const diagnostics = getTSDiagnostics(code);
  if (diagnostics.length > 0) {
    return Response.json(
      {
        is_error: true,
        result: `The code contains TypeScript diagnostics:\n${diagnostics.join('\n')}`,
        log_lines: [],
        err_lines: [],
      } satisfies WorkerOutput,
      { status: 400, statusText: 'Code execution error' },
    );
  }

  const client = new Roark({
    ...opts,
  });

  const log_lines: string[] = [];
  const err_lines: string[] = [];
  const originalConsole = globalThis.console;
  globalThis.console = {
    ...originalConsole,
    log: (...args: unknown[]) => {
      log_lines.push(util.format(...args));
    },
    error: (...args: unknown[]) => {
      err_lines.push(util.format(...args));
    },
  };
  try {
    let run_ = async (client: any) => {};
    run_ = (await tseval(`${code}\nexport default run;`)).default;
    const result = await run_(makeSdkProxy(client, { path: ['client'] }));
    return Response.json({
      is_error: false,
      result,
      log_lines,
      err_lines,
    } satisfies WorkerOutput);
  } catch (e) {
    return Response.json(
      {
        is_error: true,
        result: parseError(code, e),
        log_lines,
        err_lines,
      } satisfies WorkerOutput,
      { status: 400, statusText: 'Code execution error' },
    );
  } finally {
    globalThis.console = originalConsole;
  }
};

export default { fetch };
