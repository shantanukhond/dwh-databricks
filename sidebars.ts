import type {SidebarsConfig} from '@docusaurus/plugin-content-docs';

const sidebars: SidebarsConfig = {
  courseSidebar: [
    {
      type: 'category',
      label: 'Welcome',
      collapsed: true,
      items: [
        'index',
        'getting-started',
      ],
    },
    {
      type: 'category',
      label: '01 · Data Loading',
      collapsed: true,
      link: {
        type: 'doc',
        id: 'data-loading/index',
      },
      items: [
        {
          type: 'category',
          label: 'Core Patterns',
          collapsed: true,
          items: [
            'data-loading/batch-loading',
            'data-loading/auto-loader',
            'data-loading/micro-batches',
            'data-loading/streaming',
            'data-loading/change-data-capture',
            'data-loading/merge-scd',
          ],
        },
        {
          type: 'category',
          label: 'Extended Sources',
          collapsed: true,
          items: [
            'data-loading/message-queues',
            'data-loading/change-data-feed',
            'data-loading/jdbc-federation',
            'data-loading/zerobus',
            'data-loading/lakeflow-connect',
            'data-loading/custom-sources',
            'data-loading/delta-sharing',
          ],
        },
        {
          type: 'category',
          label: 'Reference',
          collapsed: true,
          items: [
            'data-loading/datasets',
          ],
        },
      ],
    },
    {
      type: 'category',
      label: '02 · SCD',
      collapsed: true,
      link: {
        type: 'doc',
        id: 'scd/index',
      },
      items: [
        'scd/scd-masterclass',
        {
          type: 'category',
          label: 'Types',
          className: 'sidebar-label-plain',
          collapsed: true,
          items: [
            'scd/scd-type-0',
            'scd/scd-type-1',
            'scd/scd-type-2',
            'scd/scd-type-3',
          ],
        },
        {
          type: 'category',
          label: 'Advanced',
          className: 'sidebar-label-plain',
          collapsed: true,
          items: [
            'scd/early-arriving-facts',
          ],
        },
      ],
    },
    {
      type: 'category',
      label: '03 · Genie',
      collapsed: true,
      link: {
        type: 'doc',
        id: 'genie/index',
      },
      items: [
        'genie/ontology',
        'genie/designing-domain-agents',
      ],
    },
  ],
};

export default sidebars;
