---
layout: archive
title: "Others"
permalink: /others/
author_profile: true
---

{% assign others = site.data.others %}
<div class="service others" markdown="0">
  <section aria-labelledby="talk">
    <h2 id="talk">Talks</h2>
    <div class="talk-slider">
      <button type="button" class="talk-prev" aria-label="Previous talk" aria-controls="talk-list" hidden>
        <svg viewBox="0 0 24 24" aria-hidden="true"><path d="M15 5l-7 7 7 7"/></svg>
      </button>
      <ul class="talk-list" id="talk-list" aria-label="Talks">
        {% for talk in others.talks %}
          <li>
            <header>
              <span>{{ talk.venue | escape }}</span>
              <time datetime="{{ talk.date | date: '%Y-%m-%d' }}">{{ talk.date | date: '%-d %b %Y' }}</time>
            </header>
            <h3>{{ talk.title | escape }}</h3>
            <p>{{ talk.event | escape }}</p>
            <div class="talk-meta">
              {% if talk.host %}
                <span>Hosted by {% if talk.host_url %}<a href="{{ talk.host_url | escape }}">{{ talk.host | escape }}</a>{% else %}{{ talk.host | escape }}{% endif %}</span>
              {% endif %}
              <span>
                {% if talk.location == "Online" %}
                  <svg viewBox="0 0 24 24" aria-hidden="true"><rect x="2" y="5" width="13" height="14" rx="2"/><path d="m15 10 7-4v12l-7-4z"/></svg>
                {% endif %}
                {{ talk.location | escape }}
              </span>
            </div>
          </li>
        {% endfor %}
      </ul>
      <button type="button" class="talk-next" aria-label="Next talk" aria-controls="talk-list" hidden>
        <svg viewBox="0 0 24 24" aria-hidden="true"><path d="M9 5l7 7-7 7"/></svg>
      </button>
      <div class="talk-dots" role="group" aria-label="Choose talks" hidden></div>
      <span class="talk-status" aria-live="polite" aria-atomic="true"></span>
    </div>
  </section>

  <section>
    <h2 id="honor-and-award">Honors &amp; Awards</h2>
    <ul class="awards">
      {% for award in others.awards %}
        <li>
          <svg class="{{ award.icon | default: 'gold' | escape }}" viewBox="0 0 24 24" aria-hidden="true">
            {% if award.icon == "scholarship" %}
              <path d="m1 9 11-5 11 5-11 5zM5 11v5q7 6 14 0v-5M22 10v6"/>
            {% else %}
              <path d="m6.7 13-2.3 9 5-2.4L12 22l2.6-2.4 5 2.4-2.3-9"/>
              <circle cx="12" cy="8.5" r="7.1"/>
              <path fill="currentColor" stroke="none" d="m12 4.05 1.36 2.75 3.04.44-2.2 2.15.52 3.03L12 11l-2.72 1.42.52-3.03-2.2-2.15 3.04-.44z"/>
            {% endif %}
          </svg>
          <span>{{ award.name | escape }}</span>
          <span class="service__years">{{ award.years | escape }}</span>
        </li>
      {% endfor %}
    </ul>
  </section>

  <section>
    <div class="teaching-heading">
      <h2 id="teaching">Teaching</h2>
      <span>{{ others.teaching.role | escape }} · {{ others.teaching.institution | escape }}</span>
    </div>
    <ul class="courses">
      {% for course in others.teaching.courses %}
        <li>
          <span class="service__badge">{{ course.code | escape }}</span>
          <span>{{ course.name | escape }}</span>
          <span class="service__years">{% for term in course.terms %}<span>{{ term | escape }}</span>{% endfor %}</span>
        </li>
      {% endfor %}
    </ul>
  </section>
</div>
<script src="{{ '/assets/js/talks.js' | relative_url }}" defer></script>

<!-- AY2025-26 Sem2:

* AI6125 - Multi-Agent System

AY2024-25 Sem2:

* AI6125 - Multi-Agent System

AY2024-25 Sem1:

* SC2002/CE2002/CZ2002 - Object Oriented Design & Programming

AY2023-24 Sem1:

* SC2002/CE2002/CZ2002 - Object Oriented Design & Programming

* SC3010/CE4062/CZ4062 - Computer Security

AY2022-23 Sem2:

* SC1007/CE1107/CZ1107 - Data Structures & Algorithm
* SC3010/CE4062/CZ4062 - Computer Security -->
