########################
frontend-app-discussions
########################

|license-badge| |ci-badge| |codecov-badge|

Discussions is a `frontend-base`_ app: a library that a site plugs into the
Open edX frontend shell, not a standalone micro-frontend with its own webpack
build. Its package name is ``@openedx/frontend-app-discussions``.

.. _frontend-base: https://github.com/openedx/frontend-base

*******
Purpose
*******

This app renders the Open edX discussion forums of a course: the list of posts,
topics and learners, a post with its responses and comments, and the editors
to write them.

It also puts the same pages in Learning's in-context discussions sidebar, next
to a unit, as a widget in Learning's courseware page.

*********************
Branches and Releases
*********************

``semantic-release`` publishes this app to NPM, and its branches follow
`OEP-10 ADR 0002`_:

``master``
  Unstable. Every merge publishes an alpha prerelease: on the ``latest``
  dist-tag until ``stable`` first publishes, and on ``alpha`` from then on.
  Breaking changes land here with no DEPR process and no warning, so it is not
  supported in production. All changes, bug fixes included, target this branch
  first.

``stable``
  Carries the newest stable major and owns the ``latest`` dist-tag. Changes
  arrive as backports from ``master``, and no breaking change lands after
  publication. It is cut, but has not published yet.

``n.x`` and ``n.m.x``
  Maintenance branches for majors and minors that ``stable`` has moved past.
  Each owns the dist-tag matching its own name, so consumers select a
  maintained line by semver range, e.g. ``"1.x"``.

This repository is no longer branched or tagged for Open edX releases. It
participates by published version instead, per `OEP-10 ADR 0003`_.

The legacy micro-frontend this app replaces lives on in the ``legacy-mfe``
branch, where any further ``release/RELEASENAME`` branches for it are cut, for
as long as a supported release still ships it.

.. _OEP-10 ADR 0002: https://docs.openedx.org/projects/openedx-proposals/en/latest/processes/oep-0010/decisions/0002-frontend-stable-branches.html
.. _OEP-10 ADR 0003: https://docs.openedx.org/projects/openedx-proposals/en/latest/processes/oep-0010/decisions/0003-frontend-release-strategy.html

***************
Getting Started
***************

Prerequisites
=============

A running Open edX instance serves this app's backend APIs. `Tutor`_ in
development mode is the usual choice, and ``site.config.dev.tsx`` already
points at its default hostnames.

.. _Tutor: https://github.com/overhangio/tutor

Cloning and Startup
===================

1. Clone the repo:

   ``git clone https://github.com/openedx/frontend-app-discussions.git``

2. Use the version of Node specified in the ``.nvmrc`` file.

   Other major versions of Node *may* work, but they are unsupported. The
   ``.nvmrc`` file helps set the right version via
   `nvm <https://github.com/nvm-sh/nvm>`_.

3. Install npm dependencies:

   ``cd frontend-app-discussions && npm install``

4. Start the dev server:

   ``npm run dev``

The dev server runs with ``PORT=2002 PUBLIC_PATH=/discussions`` (set in the
``dev`` script in ``package.json``) and serves the app under
`http://apps.local.openedx.io:2002/discussions <http://apps.local.openedx.io:2002/discussions>`_.
Add a course id to reach a course's forum, as in
``http://apps.local.openedx.io:2002/discussions/<course id>/posts``. The dev
server uses the site defined in ``site.config.dev.tsx``, which also installs
Learning, from its package, so that its courseware page shows the in-context
sidebar.

Local Development Against ``frontend-base``
===========================================

To develop this app and a local checkout of ``frontend-base`` together, use the
built-in npm workspace support:

.. code-block:: sh

    mkdir -p packages/frontend-base
    sudo mount --bind /path/to/frontend-base packages/frontend-base
    npm install
    npm run dev:packages

Bind mounts are used instead of symlinks because Node resolves symlinks to
their real paths, which breaks hoisted dependency resolution. When you are
done, unmount with ``sudo umount packages/frontend-base``.

*********************************
Composing Discussions into a Site
*********************************

A site adds Discussions by importing ``discussionsApp`` and listing it in its
site config's ``apps``, next to the shell, header and footer apps.
``site.config.dev.tsx`` in this repository is a complete example:

.. code-block:: tsx

    import { discussionsApp } from '@openedx/frontend-app-discussions';

    const siteConfig: SiteConfig = {
      // ...
      apps: [
        shellApp,
        headerApp,
        footerApp,
        discussionsApp,
      ],
    };

Sites that build their own route tree can use the exported
``discussionsRoutes`` instead. Such a site gets no in-context sidebar: the
sidebar widget comes with ``discussionsApp``'s slots, not with its routes.

Routes and Roles
================

The app mounts one route, ``/discussions/<course id>/...``: the forum itself,
with the role ``org.openedx.frontend.role.discussions``. It shows the shell's
header, footer and course bar, with the course's tabs. The sub-paths are the
ones the LMS already links to, such as
``/discussions/<course id>/posts/<thread id>``,
``/discussions/<course id>/topics/<topic id>`` and
``/discussions/<course id>/learners``. ``/discussions`` on its own shows the
shell's "not found" page.

Learning finds the forum by its role, for the course's discussion tab, so the
tab works whether Discussions is installed in the same site or provided as an
external route.

The In-Context Sidebar
======================

Discussions also adds a widget to Learning's courseware page, beside the unit:
a trigger above the unit, and a panel that shows the unit's posts. It is a
`sidebar widget`_ under the ID
``org.openedx.frontend.widget.discussions.sidebar.v1``, made of three
operations in Learning's two auxiliary sidebar slots
(``org.openedx.frontend.slot.learning.auxiliarySidebarTrigger.v1`` and
``org.openedx.frontend.slot.learning.auxiliarySidebar.v1``): the trigger, the
panel, and the panel's availability check. A site that installs both apps gets
the sidebar, with no configuration.

The widget is available on a unit whose discussion topic is enabled in context.
To know that, its availability check loads the course's discussion
configuration and its topics, once Learning's course metadata shows a
discussion tab. Learning calls the check while it renders, which is what lets
it load data of its own. The trigger and the panel do not check the topic
again: Learning shows them only while the widget is available, so a site that
replaces the availability check decides alone where the sidebar shows.

The panel renders the app right into Learning's page, not in an iframe, and
starts at ``/<course id>/category/<unit id>``. That place is held in React
state, not in the URL: moving around the panel never changes Learning's URL or
history, and closing the panel, moving to another unit or reloading the page
starts it over at the unit's posts. Links in the panel point at the same place
in the forum, so opening one in a new tab, or copying it, gives the full page.

The sidebar only exists when Learning is installed in the same site:

- Discussions has ``@openedx/frontend-app-learning`` as a peer dependency,
  since the widget's chunk imports Learning's sidebar components, and a site's
  build resolves that import whether or not the chunk ever loads. A site with
  Discussions and no Learning installs the package without running it.
- Both apps must be imported by package name, so that the panel and Learning's
  sidebar provider share one copy of Learning.

A site switches the sidebar off by removing the widget's panel: the trigger
goes with it, and so does the availability check.

.. code-block:: tsx

   import { App, WidgetOperationTypes } from '@openedx/frontend-base';

   const noDiscussionsSidebarApp: App = {
     appId: 'org.example.app.noDiscussionsSidebar',
     slots: [
       {
         slotId: 'org.openedx.frontend.slot.learning.auxiliarySidebar.v1',
         op: WidgetOperationTypes.REMOVE,
         relatedId: 'org.openedx.frontend.widget.discussions.sidebar.v1',
       },
     ],
   };

To replace it, remove it this way and register a widget of your own under a new
ID. A ``condition`` on the removal limits it the same way. Learning's
`sidebar widget`_ documentation covers the rest: replacing only the trigger,
putting another widget ahead of this one, or changing its availability check.

A site that wants the default check and a condition of its own builds on the
exported ``useDiscussionsSidebarAvailable``. It is a hook, so the new check
calls it every time, before anything else:

.. code-block:: tsx

   import { App, WidgetOperationTypes } from '@openedx/frontend-base';
   import { useDiscussionsSidebarAvailable } from '@openedx/frontend-app-discussions';

   // The sidebar, for staff only.
   const useStaffDiscussionsSidebar = (context) => {
     const isAvailable = useDiscussionsSidebarAvailable(context);
     return isAvailable && !!context.course.isStaff;
   };

   const staffDiscussionsSidebarApp: App = {
     appId: 'org.example.app.staffDiscussionsSidebar',
     slots: [
       {
         slotId: 'org.openedx.frontend.slot.learning.auxiliarySidebar.v1',
         relatedId: 'org.openedx.frontend.widget.discussions.sidebar.v1',
         op: WidgetOperationTypes.OPTIONS,
         options: { isAvailable: useStaffDiscussionsSidebar },
       },
     ],
   };

The widget ID that Learning used for the same sidebar
(``org.openedx.frontend.widget.learning.discussionsSidebar.v1``) is retired,
with no alias.

The converted Discussions and the converted Learning go together. A site runs
both as frontend-base apps, or both as legacy micro-frontends: mixing them is
not supported. The legacy ``?inContextSidebar`` query parameter is gone, and a
URL that carries it now opens the full forum, not the sidebar. So is the
chromeless ``/discussions/sidebar`` route that Learning used to embed in an
iframe, with its role, ``org.openedx.frontend.role.discussionsSidebar``.

.. _sidebar widget: https://github.com/openedx/frontend-app-learning/blob/master/src/courseware/course/sidebar/README.md

Configuration
=============

This app is not configured by build-time environment variables any more. It
reads one key from app config. A site sets it in ``commonAppConfig``, which
applies to every app on the site, or in the app's own ``config``, which wins:

.. code-block:: tsx

    apps: [
      // ...
      { ...discussionsApp, config: { ENABLE_PROFILE_IMAGE: true } },
    ],

.. list-table::
   :widths: 30 50 20
   :header-rows: 1

   * - Name
     - Description / Usage
     - Default

   * - ``ENABLE_PROFILE_IMAGE``
     - Shows the authors' profile images next to posts, responses and
       comments. Accepts a boolean or the string ``'true'``.
     - ``false``

The LMS URL and the site name come from the site config's ``lmsBaseUrl`` and
``siteName``. The rest comes from the LMS, per course, through its discussion
settings: the discussion provider, whether posting is enabled, and whether
reCAPTCHA is on, with its site key.

The app does not take other apps' URLs as config keys. The links the sidebar
gives to the forum go to the route the site provides for the
``org.openedx.frontend.role.discussions`` role.

External Scripts
================

Posts can contain math, which `MathJax`_ renders. The app loads MathJax 3 from
jsDelivr through its ``externalScripts``, so the script is added when the site
initializes, on every page of the site, not only in Discussions. If
``window.MathJax`` is already set, the app leaves it alone.

.. _MathJax: https://www.mathjax.org/

*****
Slots
*****

This app offers no slots. It adds its sidebar widget to Learning's (see `The
In-Context Sidebar`_ above), where a site can remove it, replace it or put
another widget ahead of it, as with any sidebar widget. The header, the footer
and the course tabs belong to the shell, so they are customized through the
shell's slots. The legacy
plugin slots ``org.openedx.frontend.layout.header_discussions.v1`` and
``org.openedx.frontend.layout.footer.v1`` are gone, with no replacement in this
app.

**********
Developing
**********

Project Structure
=================

The layout follows the standard `frontend-base app layout`_:

- ``src/app.ts``: the app definition imported by ``site.config.*.tsx``,
  including its ``defaultConfig``, ``externalScripts`` and slot operations.
- ``src/constants.ts``: the app's ``appId``, route role, and the IDs of its
  sidebar widget and of Learning's slots it goes in.
- ``src/index.ts``: the package's public exports.
- ``src/routes.tsx``: the app's routes.
- ``src/Main.tsx``: the root component for the app's routes.
- ``src/pages/``: the forum's page.
- ``src/widgets/InContextSidebar/``: the in-context sidebar widget: its slot
  operations (``app.tsx``), its availability check, the trigger and the panel.
- ``src/routing/``: the routing primitives the app's components use (see
  below).
- ``src/mathjax.ts``: the MathJax loader.
- ``src/style.scss``: the app's styles.

Everything else under ``src/`` is organized by feature, following the ADR
`Feature-based Application Organization`_.

Routing
-------

The components under ``src/discussions/`` and ``src/components/`` import
``Link``, ``Routes``, ``useLocation``, ``useNavigate`` and the rest from
``@src/routing``, not from ``react-router-dom``, and lint enforces it. In the
full app, each of those is react-router's own. The sidebar panel cannot have a
router of its own (react-router refuses to render one inside Learning's), so
it wraps the app in an ``EmbeddedRouter``: a context that holds the panel's
place in React state, which the same exports then read and change instead of
the URL. That is what lets one set of components run in both.

.. _frontend-base app layout: https://github.com/openedx/frontend-base/blob/main/docs/how_tos/migrate-frontend-app.md#src-file-structure
.. _Feature-based Application Organization: ./docs/decisions/0002-feature-based-application-organization.rst

Lint and Tests
==============

``npm run lint`` checks the code with frontend-base's lint rules, and
``npm run lint:fix`` fixes what it can. ``npm run test`` runs the test suite.

Build Process Notes
===================

``npm run build`` compiles the library into ``dist/`` with ``tsc`` and
``tsc-alias``, and copies the SCSS and asset files across. This is what gets
published and what sites consume.

``npm run build:ci`` runs ``openedx build`` against ``site.config.ci.tsx``, so
webpack goes through the whole app. It catches problems, such as broken
lazy-loaded imports or stylesheets, that ``tsc`` and Jest do not.

TinyMCE Content Styles
======================

The post editor is TinyMCE, which needs its content stylesheets as strings.
They live in ``src/components/tinymceContentCss.js``, a generated module.
After upgrading TinyMCE, regenerate it with ``npm run tinymce:css``, which
reads the stylesheets from ``node_modules/tinymce``.

Internationalization
====================

``make pull_translations`` pulls the translated messages with ``atlas``. See
the `frontend-base i18n how-to`_ for the rest.

.. _frontend-base i18n how-to: https://github.com/openedx/frontend-base/blob/main/docs/how_tos/i18n.rst

************
Getting Help
************

Please tag **@openedx/edx-infinity** on any PRs or issues. Thanks.

If you're having trouble, we have `discussion forums`_ where you can connect
with others in the community.

Our real-time conversations are on Slack. You can request a `Slack
invitation`_, then join our `community Slack workspace`_. Because this is a
frontend repository, the best place to discuss it would be in the `#wg-frontend
channel`_.

For anything non-trivial, the best path is to open an issue in this repository
with as many details about the issue you are facing as you can provide.

https://github.com/openedx/frontend-app-discussions/issues

For more information about these options, see the `Getting Help`_ page.

.. _discussion forums: https://discuss.openedx.org
.. _Slack invitation: https://openedx.org/slack
.. _community Slack workspace: https://openedx.slack.com/
.. _#wg-frontend channel: https://openedx.slack.com/archives/C04BM6YC7A6
.. _Getting Help: https://openedx.org/getting-help

************
Contributing
************

Details about how to become a contributor to the Open edX project may be found
in `How to contribute`_.

.. _How to contribute: https://docs.openedx.org/en/latest/developers/references/developer_guide/process/index.html

The PR description template is applied automatically when you open a PR from
the GitHub interface. Otherwise, you can find it at
`pull_request_template.md <https://github.com/openedx/frontend-app-discussions/blob/master/.github/pull_request_template.md>`_.

This project is currently accepting all types of contributions, bug fixes and
security fixes.

****************************
The Open edX Code of Conduct
****************************

All community members are expected to follow the `Open edX Code of Conduct`_.

.. _Open edX Code of Conduct: https://openedx.org/code-of-conduct/

******
People
******

The assigned maintainers for this component and other project details may be
found in `Backstage`_. Backstage pulls this data from the ``catalog-info.yaml``
file in this repo.

.. _Backstage: https://backstage.openedx.org/catalog/default/component/frontend-app-discussions

*******
License
*******

The code in this repository is licensed under the AGPLv3 unless otherwise
noted.

Please see `LICENSE <LICENSE>`_ for details.

*************************
Reporting Security Issues
*************************

Please do not report security issues in public. Please email security@openedx.org.

.. |license-badge| image:: https://img.shields.io/badge/license-AGPL-informational
   :target: https://github.com/openedx/frontend-app-discussions/blob/master/LICENSE
   :alt: License

.. |ci-badge| image:: https://github.com/openedx/frontend-app-discussions/actions/workflows/ci.yml/badge.svg
   :target: https://github.com/openedx/frontend-app-discussions/actions/workflows/ci.yml
   :alt: Continuous Integration

.. |codecov-badge| image:: https://codecov.io/gh/openedx/frontend-app-discussions/branch/master/graph/badge.svg?token=3z7XvuzTq3
   :target: https://codecov.io/gh/openedx/frontend-app-discussions
   :alt: Codecov
