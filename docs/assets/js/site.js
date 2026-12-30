'use strict';

(function () {
  // Theme: stored preference wins; first visit follows prefers-color-scheme.
  var themeToggle = document.getElementById('theme-toggle');
  var themeToggleEl = themeToggle;

  function storedTheme() {
    try {
      var value = localStorage.getItem('theme');
      return value === 'light' || value === 'dark' ? value : null;
    } catch (err) {
      return null;
    }
  }

  function persistTheme(theme) {
    try {
      localStorage.setItem('theme', theme);
    } catch (err) {
      // Storage unavailable (private mode, file protocol); theme still applies.
    }
  }

  function applyTheme(theme) {
    document.documentElement.setAttribute('data-theme', theme);
  }

  function initialTheme() {
    var stored = storedTheme();
    if (stored) return stored;
    return window.matchMedia('(prefers-color-scheme: light)').matches ? 'light' : 'dark';
  }

  function toggleTheme() {
    var current = document.documentElement.getAttribute('data-theme') === 'light' ? 'light' : 'dark';
    var next = current === 'light' ? 'dark' : 'light';
    applyTheme(next);
    persistTheme(next);
  }

  applyTheme(initialTheme());
  if (themeToggleEl) themeToggleEl.addEventListener('click', toggleTheme);

  // Copy buttons: explicit data-copy-text wins, then the scoped terminal command.
  function copyText(text, button) {
    function done() {
      if (!button) return;
      var original = button.getAttribute('data-copy-label');
      if (!original) {
        original = button.textContent.trim();
        button.setAttribute('data-copy-label', original);
      }
      button.textContent = 'Copied';
      window.setTimeout(function () {
        button.textContent = original;
      }, 1600);
    }
    if (navigator.clipboard && navigator.clipboard.writeText) {
      navigator.clipboard.writeText(text).then(done, function () {
        fallbackCopy(text);
        done();
      });
    } else {
      fallbackCopy(text);
      done();
    }
  }

  function fallbackCopy(text) {
    var area = document.createElement('textarea');
    area.value = text;
    area.setAttribute('readonly', '');
    area.style.position = 'absolute';
    area.style.left = '-9999px';
    document.body.appendChild(area);
    area.select();
    try {
      document.execCommand('copy');
    } catch (err) {
      // Clipboard unavailable; nothing else to do.
    }
    document.body.removeChild(area);
  }

  document.querySelectorAll('[data-copy]').forEach(function (button) {
    button.addEventListener('click', function () {
      var explicit = button.getAttribute('data-copy-text');
      if (explicit) {
        copyText(explicit, button);
        return;
      }
      var widget = button.closest('[data-terminal]');
      var command = widget ? widget.querySelector('[data-scope-command]') : null;
      if (command) copyText(command.textContent.trim(), button);
    });
  });

  // Install scope tabs (Project / Global), scoped per terminal widget.
  document.querySelectorAll('[data-scope-tabs]').forEach(function (tabs) {
    var widget = tabs.closest('[data-terminal]');
    var command = widget ? widget.querySelector('[data-scope-command]') : null;
    tabs.querySelectorAll('[data-scope]').forEach(function (tab) {
      tab.addEventListener('click', function () {
        tabs.querySelectorAll('[data-scope]').forEach(function (item) {
          var active = item === tab;
          item.classList.toggle('active', active);
          item.setAttribute('aria-selected', active ? 'true' : 'false');
        });
        if (command) {
          var value = tab.getAttribute('data-scope') === 'global'
            ? command.getAttribute('data-global')
            : command.getAttribute('data-project');
          if (value) command.textContent = value;
        }
      });
    });
  });

  // How-it-works tabs (single run / batch / second-pass / turbo / sandbox).
  document.querySelectorAll('[data-tabs]').forEach(function (container) {
    var tabs = container.querySelectorAll('[data-tab]');
    tabs.forEach(function (tab) {
      tab.addEventListener('click', function () {
        var target = tab.getAttribute('data-tab');
        tabs.forEach(function (item) {
          var active = item === tab;
          item.classList.toggle('active', active);
          item.setAttribute('aria-selected', active ? 'true' : 'false');
        });
        container.querySelectorAll('[data-tab-panel]').forEach(function (panel) {
          var active = panel.getAttribute('data-tab-panel') === target;
          panel.classList.toggle('active', active);
          if (active) {
            panel.removeAttribute('hidden');
          } else {
            panel.setAttribute('hidden', '');
          }
        });
      });
    });
  });

  // Catalog search and group filter pills.
  var searchInput = document.getElementById('skill-search');
  var pills = document.querySelectorAll('#filter-pills .filter-pill');
  var activeFilter = 'all';

  function applyCatalogFilter() {
    var query = searchInput ? searchInput.value.trim().toLowerCase() : '';
    var visible = 0;
    document.querySelectorAll('.skill-card').forEach(function (card) {
      var matchesGroup = activeFilter === 'all' || card.getAttribute('data-group') === activeFilter;
      var matchesQuery = !query || card.textContent.toLowerCase().indexOf(query) !== -1;
      var show = matchesGroup && matchesQuery;
      card.toggleAttribute('hidden', !show);
      if (show) visible++;
    });
    var counter = document.getElementById('visible-skills-count');
    if (counter) counter.textContent = String(visible);
    var noResults = document.getElementById('no-results');
    if (noResults) noResults.toggleAttribute('hidden', visible !== 0);
  }

  if (searchInput) searchInput.addEventListener('input', applyCatalogFilter);
  pills.forEach(function (pill) {
    pill.addEventListener('click', function () {
      pills.forEach(function (item) { item.classList.remove('active'); });
      pill.classList.add('active');
      activeFilter = pill.getAttribute('data-filter') || 'all';
      applyCatalogFilter();
    });
  });

  // Skill modal: full text comes from the build-time embedded data island.
  var modal = document.getElementById('skill-modal');
  var modalTitle = document.getElementById('skill-modal-title');
  var modalBody = document.getElementById('skill-modal-body');
  var modalClose = document.getElementById('skill-modal-close');
  var modalCopy = document.getElementById('skill-modal-copy');
  var modalGithub = document.getElementById('skill-modal-github');
  var skillsData = {};
  var modalSkill = null;
  var lastInvokingButton = null;
  var previousBodyOverflow = null;

  function lockBodyScroll() {
    if (previousBodyOverflow !== null || !document.body) return;
    previousBodyOverflow = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
  }

  function restoreAfterModalClose() {
    if (previousBodyOverflow !== null && document.body) {
      document.body.style.overflow = previousBodyOverflow;
    }
    previousBodyOverflow = null;
    if (lastInvokingButton) {
      var button = lastInvokingButton;
      lastInvokingButton = null;
      button.focus();
    }
  }

  try {
    var island = document.getElementById('skills-data');
    if (island) skillsData = JSON.parse(island.textContent || '{}');
  } catch (err) {
    skillsData = {};
  }

  function openSkillModal(name, button) {
    if (!modal || !modalTitle || !modalBody) return;
    modalSkill = name;
    lastInvokingButton = button || null;
    modalTitle.textContent = name;
    modalBody.textContent = typeof skillsData[name] === 'string' ? skillsData[name] : '';
    if (modalGithub) {
      modalGithub.href = 'https://github.com/jpolvora/spec-driven-workflow/blob/master/skills/' + encodeURIComponent(name) + '/SKILL.md';
    }
    lockBodyScroll();
    if (typeof modal.showModal === 'function') {
      if (!modal.open) modal.showModal();
    } else {
      modal.setAttribute('open', '');
    }
    if (modalClose) modalClose.focus();
  }

  function closeSkillModal() {
    if (!modal) return;
    if (typeof modal.close === 'function' && modal.open) {
      modal.close();
    } else {
      modal.removeAttribute('open');
    }
    restoreAfterModalClose();
  }

  document.querySelectorAll('.view-skill-btn').forEach(function (button) {
    button.addEventListener('click', function () {
      openSkillModal(button.getAttribute('data-skill') || '', button);
    });
  });

  if (modalClose) modalClose.addEventListener('click', closeSkillModal);
  if (modal) {
    modal.addEventListener('click', function (event) {
      if (event.target === modal) closeSkillModal();
    });
    modal.addEventListener('keydown', function (event) {
      if (event.key === 'Escape') closeSkillModal();
    });
    // Native Escape closes a modal dialog without our close handler running;
    // the close event still fires, so restore scroll lock and focus there too.
    modal.addEventListener('close', restoreAfterModalClose);
  }
  if (modalCopy) {
    modalCopy.addEventListener('click', function () {
      if (modalSkill && typeof skillsData[modalSkill] === 'string') {
        copyText(skillsData[modalSkill], modalCopy);
      }
    });
  }

  // Scroll progress bar and dot-nav scrollspy.
  var progress = document.getElementById('scroll-progress');
  var dotItems = document.querySelectorAll('.dot-nav-item[data-section]');

  function onScroll() {
    var max = document.documentElement.scrollHeight - window.innerHeight;
    var ratio = max > 0 ? (window.scrollY / max) * 100 : 0;
    if (progress) progress.style.width = ratio + '%';
  }
  window.addEventListener('scroll', onScroll, { passive: true });
  onScroll();

  if ('IntersectionObserver' in window && dotItems.length) {
    var observer = new IntersectionObserver(function (entries) {
      entries.forEach(function (entry) {
        if (!entry.isIntersecting) return;
        dotItems.forEach(function (item) {
          item.classList.toggle('active', item.getAttribute('data-section') === entry.target.id);
        });
      });
    }, { rootMargin: '-40% 0px -55% 0px' });
    dotItems.forEach(function (item) {
      var section = document.getElementById(item.getAttribute('data-section'));
      if (section) observer.observe(section);
    });
  }
})();
