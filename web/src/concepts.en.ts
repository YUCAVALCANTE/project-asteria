import type { Concept } from "./concepts";

export const conceptsEn: Record<Concept, readonly [string, string, string]> = {
  doi19: [
    "DOI",
    "A permanent identifier for a publication. It works like an address that follows the article even when the journal's website changes.",
    "If two searches return the same DOI, we show a single reference. A DOI does not guarantee that the article explains the signal.",
  ],
  caseAlert: [
    "Alert criterion",
    "TESS observes the sky in periods called sectors. The main segment of each of two different sectors must show the same direction, an index of at least 2 and three or more consecutive measurements above four times the noise.",
    "Three peaks in the same sector count as a single sector. The priority asks for human review and does not confirm a discovery.",
  ],
  autoencoder: [
    "Autoencoder",
    "A network that summarizes a sequence of measurements and tries to rebuild the sequence from that summary alone.",
    "Here, 31 measurements become five numbers. If the rebuilt curve ends up far from the input, the segment deserves a review.",
  ],
  oddity: [
    "Anomaly index",
    "We compare the reconstruction error with a value that exceeds about 99% of the errors in windows from other stars used for calibration.",
    "An index of 2 means twice that value. Many windows of the same curve overlap. This does not give a probability of discovery.",
  ],
  btjd17: [
    "BTJD time",
    "The clock used in these TESS curves. The time is corrected to the Solar System's center of mass and expressed in days.",
    "To get BJD on the TDB scale, add 2,457,000 to the number shown. The chart uses minutes since the start of the segment.",
  ],
  noise17: [
    "Noise scale",
    "We estimate how much the brightness usually varies between consecutive measurements, without crossing gaps in the data. We use the larger of this robust estimate and the median uncertainty reported by the instrument.",
    "A variation four times larger stands out. Even a run of points can have an instrumental origin.",
  ],
  sensitivity16: [
    "Sensitivity",
    "Of all the transits we know exist in this sample, what fraction did the model find?",
    "If there were ten and the model recovered two, the sensitivity was 20%.",
  ],
  false16: [
    "False positives",
    "Signals accepted by the model in stars from the negative group, which contains phenomena mistaken for transits.",
    "One star passing in front of another can produce a dip in brightness similar to that of a planet.",
  ],
  wrong16: [
    "Wrong peak",
    "The star has a known transit, but the model accepted a different repetition in brightness.",
    "Even if the star has a planet, we need to get right when the transit happens and how often it repeats.",
  ],
  residual: [
    "Residual CNN",
    "This network learns to change its representation of the signal little by little. A shortcut adds the earlier information to the learned transformation.",
    "The network compares the curve of a full cycle with a zoomed view of the dip in light.",
  ],
  multiscale: [
    "Multiscale CNN",
    "This network looks for patterns using windows of three sizes at the same time.",
    "A narrow window can highlight a quick edge, and a wide window can capture the shape of the whole dip in light.",
  ],
  tessField: [
    "TESS sector",
    "During one part of the mission, the telescope observes a region of the sky and repeatedly measures the light of the stars. Each observing period gets a number.",
    "A star can return to the field of view in another sector. The two curves show different epochs of the same star.",
  ],
  sbone: [
    "SB1 · Spectroscopic binary",
    "The lines in a star's light shift as it moves toward us and away from us. Gaia detected one set of lines, consistent with a star in orbit.",
    "It is like hearing only one of the voices in a duet. The other may be too faint to appear separately.",
  ],
  arcsecond: [
    "Arcsecond",
    "A measure of angle on the sky. One degree contains 3,600 arcseconds.",
    "Two points close together in the image can still be very far from each other in space.",
  ],
  aiScore: [
    "Model score",
    "Each of the 300 trees compares the measurements with training examples. The average of the answers spreads 100 points across four groups. The highest value indicates the chosen class.",
    "If one group gets 40 points and the others get 30, 20 and 10, it comes first. This does not mean there is a 40% chance of a planet.",
  ],
  blindQuarter: [
    "Blind search by quarter",
    "The program receives only the light curve of that segment and looks for a regular interval between dips. Only then do we compare the result with the period recorded by Kepler.",
    "If the catalog says 10 days and the search finds 10.04 days, the difference is less than 1%. The match alone does not identify the cause.",
  ],
  reviewQuarter: [
    "Kepler quarters",
    "Kepler divided its observations into campaigns numbered from 0 to 17, identified by the letter Q. Most of them lasted about three months.",
    "Q4 is one of those campaigns. A star can be missing from some files or have little data in a quarter.",
  ],
  sapPair: [
    "Two measurements of the same light",
    "Aperture flux adds up the light of the pixels chosen to follow the star. Corrected flux tries to remove effects of the telescope. We use the same passages in both readings when available.",
    "If the dip appears only after the correction, it is worth looking at the processing more carefully. Both versions come from the same telescope.",
  ],
  resistance: [
    "Without the largest dip",
    "We recalculate the median after removing the deepest dip. This helps show whether a single episode weighs heavily on the result. We require three usable passages.",
    "With dips of 10, 30 and 500 ppm, the median is 30. Without the largest, it becomes 20 ppm.",
  ],
  archiveEvent: [
    "Kepler event · TCE",
    "When a series of dips in brightness passes the criteria of the Kepler detector, it gets a number within that star. It is a clue that still needs to be investigated.",
    "Event 3 is the third series recorded for the star. A single event can bring together dozens of passages. Noise and eclipses can also produce events.",
  ],
  reviewPoints: [
    "Review priority",
    "We add one point for each of the five conditions met. A missing measurement earns no point. The limits are exploratory choices made by this project.",
    "A signal with 5 out of 5 meets all five filters and can still be an instrument glitch. The score is not a percentage of certainty.",
  ],
  transitPath: [
    "Impact parameter",
    "Shows where the object would pass in front of the star, according to the model. We measure the distance to the center using the star's radius as the unit.",
    "Zero means the passage would cross the center. Near one, it would pass along the edge. The value depends on the fit made by Kepler.",
  ],
  refit: [
    "Fitted period",
    "The orbital period that best aligns the dips in the curves used for the fit. We test intervals close to the initial value before opening the reserved curves.",
    "An error of one minute per orbit shifts the prediction by a hundred minutes after a hundred orbits. Finding a good alignment in one group of data does not guarantee that it repeats in another.",
  ],
  offsets: [
    "Time shifts",
    "We keep the interval between passages and shift the whole sequence to other times. That lets us check whether similar dips also appear at moments other than the predicted ones.",
    "If a prediction beats 60% of these comparisons, about 40% produced equal or larger dips. The times use the same curve and can share measurements.",
  ],
  localDepth: [
    "Local median dip",
    "At each predicted passage, we compare the typical brightness at the center with the brightness just before and after. Then we sort the differences and use the middle value, called the median.",
    "If three dips measure 20, 40 and 900 ppm, the median is 40 ppm. A negative value means that, in this comparison, the star got brighter.",
  ],
  watch: [
    "Different period",
    "We compare the interval between dips in brightness with the main peaks already stored for the same star. A difference of at least 1% from all of them gets this mark.",
    "For example, a 6-day repetition after a 3-day one may be the same signal with missed passages. The cutoff is for triage and does not identify a planet on its own.",
  ],
  queue: [
    "Signal queue",
    "Each row is the strongest repetition in a light curve. A star observed in several sectors can have several rows. The same star can have other signals.",
    "The program calculates a peak even in noisy measurements. Entering the queue does not mean we found a planet.",
  ],
  priority: [
    "Review priority",
    "The suggested order for reading the curves. The program counts how many passages were measured, looks for alerts and compares three results with their limits.",
    "A high-priority signal deserves inspection. It can be a known planet, a double star or another phenomenon.",
  ],
  agreement: [
    "Agreement between methods",
    "We compare the BLS search and two version 1 models with the limits chosen during validation. They all look at the same signal and can be wrong together.",
    "3 of 3 means that all of them reached the limit. This number does not measure the chance that a planet exists.",
  ],
  depth: [
    "Signal depth",
    "The fraction of the brightness that seems to disappear during a passage, estimated here by the BLS search.",
    "A dip of 1,000 parts per million (ppm) corresponds to 0.1% of the star's light.",
  ],
  review: [
    "Human review",
    "Your working decision about a curve. You can follow a signal, archive it or go back to analyzing it.",
    "Archiving keeps the observation and your notes. No decision made here changes the catalog or trains the models.",
  ],
  gaia: [
    "Gaia DR3",
    "Gaia is a European Space Agency mission that measured where the stars are and how they move. DR3 is its third data release.",
    "The long number identifies a source in that release. It links the NASA record to the matching point on the map.",
  ],
  coords: [
    "Coordinates on the sky",
    "Right ascension and declination work like longitude and latitude on the sky. Together they give the direction in which we see the star.",
    "Imagine pointing a flashlight. The coordinates say where to point. The distance says how far the light has to travel.",
  ],
  parallax: [
    "Parallax",
    "Close one eye and then the other while looking at your finger. It seems to change position against the background. As the Earth goes around the Sun, it lets us do something similar with the stars.",
    "The smaller the shift, the farther the star. Here we divide 1,000 by the parallax in milliarcseconds (mas) to estimate the distance in parsecs.",
  ],
  ruwe: [
    "Fit quality (RUWE)",
    "Shows whether the motion of a single star explains the positions measured by Gaia well. A value near 1 usually indicates good agreement.",
    "As a precaution, the map leaves out values above 1.4. A double star can complicate this measurement.",
  ],
  light: [
    "Light-year",
    "The distance light travels in a year. It is a measure of length, like the kilometer.",
    "If a star is 40 light-years away, we see it as it was about 40 years ago.",
  ],
  axis: [
    "Semi-major axis",
    "Half of the longest width of the orbit. If the orbit is circular, it is the distance from the planet to the star. In an elongated orbit, that distance varies.",
    "One astronomical unit (AU) is about 150 million kilometers. The Earth's orbit has a semi-major axis of approximately 1 AU.",
  ],
  ecc: [
    "Eccentricity",
    "Measures how far an orbit departs from the shape of a circle. Zero indicates a circular orbit. The closer to 1, the more elongated the ellipse.",
    "When the value is unknown, we use a circle to illustrate the period. This does not mean the real orbit is circular.",
  ],
  planet: [
    "Exoplanet",
    "A planet outside the Solar System. The ones shown here orbit other stars.",
    "In Kepler-6 b, Kepler-6 is the name of the star. The letter b identifies a planet in that system.",
  ],
  star: [
    "Star",
    "A hot sphere of gas that produces light. The Sun is the star closest to us.",
    "In Asteria, the telescope measures the star's light. A small change in that light can give clues about a planet passing in front of it.",
  ],
  orbit: [
    "Orbit",
    "The path a planet follows around its star, held by gravity.",
    "The animation simplifies this path and enlarges the planet so you can see it. Rotating the view only changes the point of observation.",
  ],
  period: [
    "Orbital period",
    "The time the planet takes to go once around its star. It is how long a year lasts on that planet.",
    "The Earth takes about 365 days. If the record shows 3.2 d, each orbit lasts a little over three Earth days. A passage in front of the star lasts much less.",
  ],
  radius: [
    "Planet radius",
    "The distance from the center of the planet to its edge. The symbol R⊕ uses the Earth's radius as the unit.",
    "A planet of 2 R⊕ has twice the Earth's radius. In front of the same star, it can hide about four times more light than a planet of 1 R⊕. The radius alone does not reveal the mass.",
  ],
  distance: [
    "Distance to the system",
    "The distance between us and the planet's star. The catalog uses pc, short for parsec. One parsec is about 3.26 light-years.",
    "If it shows 10 pc, the light we receive today traveled for about 33 years to get here. The separation between the planet and its star is a different measurement.",
  ],
  discovery: [
    "Discovery",
    "Brings together the year, the technique and, when reported, the observatory or mission that discovered the planet.",
    "For example, “2010 · Transit · Kepler” means the discovery was announced in 2010, based on small dips in brightness seen by Kepler. The planet already existed before that.",
  ],
  uncertainty: [
    "Measurement uncertainty",
    "Every measurement has a margin of uncertainty. The symbol ± shows how much the value can vary up or down, according to the source.",
    "If the radius is 2 ± 0.1 R⊕, the range goes from 1.9 to 2.1. Two different margins mean that the uncertainty is larger on one side.",
  ],
  missing: [
    "Missing or limited value",
    "The dash means that the selected source does not report this value. The quantity can exist even without a published measurement.",
    "The < sign indicates an upper limit and > indicates a lower limit. For example, < 3 R⊕ means the estimated radius is below three Earth radii.",
  ],
  solution: [
    "Default solution",
    "A team can recalculate the properties of a planet when new observations arrive. NASA chooses one of the analyses as the main reference in the PS table of planetary systems.",
    "The name and year next to it identify the source of that analysis. A catalog record and an old Kepler analysis can show slightly different values.",
  ],
  catalog: [
    "Cataloged",
    "Information recorded in a scientific database. The catalog organizes measurements and says where they came from.",
    "If the record shows one period and the detector finds another, both values stay visible. A new analysis in Asteria does not change the NASA record.",
  ],
  confirmed: [
    "Confirmed planet",
    "Researchers gathered enough evidence to accept that the signal comes from a planet. Here, this classification is the one published in the catalog.",
    "A dip in brightness can also come from another star. To confirm a planet, astronomers need to weigh alternative explanations. A high AI score is not enough.",
  ],
  eclipse: [
    "Sign of a stellar eclipse",
    "Two stars can orbit each other. Seen from here, one can pass in front of the other and block part of the light. The dip in brightness can look like the passage of a planet.",
    "One clue is a deep dip followed by a shallower one, in sequence. This can happen because the two stars have different brightnesses. The sign calls for investigation and does not confirm that the pair exists.",
  ],
  nontransit: [
    "Signal without a transit shape",
    "The brightness changed, but the shape of that change does not look like the regular passage of a planet in front of the star.",
    "A very fast dip followed by a slow return to normal can come from the instrument. The star itself can also vary. The shape alone does not identify the cause.",
  ],
  false: [
    "False positive",
    "A signal drew attention because it looked like a planet, but the investigation pointed to another explanation.",
    "A nearby star can lose brightness during an eclipse and affect the measurement. “Other false positives” gathers the cases outside the two specific categories shown above.",
  ],
  alarm: [
    "False alarm",
    "The detector accepted a signal as a possible planet, although the test reference classifies it as negative.",
    "If the table says 2 of 20, the model was wrong in two of the twenty negative cases. To know how many planets it missed, look at the recovered column too.",
  ],
  transit: [
    "Transit",
    "Happens when a planet passes between us and its star, hiding a small part of its light.",
    "Imagine a tiny ball passing in front of a distant lamp. The brightness drops for a while and returns to normal. If the planet passes above or below the star from our point of view, we do not see that dip.",
  ],
  duration: [
    "Transit duration",
    "How much time passes between the start and the end of a single passage of the planet in front of the star.",
    "A passage can last 3 hours and repeat every 5 days. The 3 hours are the duration. The 5 days are the orbital period.",
  ],
  inclination: [
    "Orbital inclination",
    "Shows the angle from which we see the orbit. Near 90°, we see the path edge-on, which favors the passage of the planet in front of the star.",
    "When you lower the angle in the simulator, the path may stop crossing the star's disk. The planet stays in orbit but no longer produces a visible transit.",
  ],
  curve: [
    "Light curve",
    "A chart of a star's brightness over time. Each point comes from one measurement. Time moves from left to right. The lower the point, the less light reached the telescope.",
    "Look for small valleys that repeat at the same interval. They may indicate a planet. An empty space means there is no valid measurement there.",
  ],
  flux: [
    "Light flux",
    "The amount of light the telescope receives per area and per time. Here we compare each measurement with the star's usual brightness.",
    "The zero line represents that reference brightness. A point below zero means less light arrived than usual, not that the star went out.",
  ],
  ppm: [
    "Parts per million · ppm",
    "A way to express very small changes in brightness. Imagine the usual brightness divided into one million equal parts.",
    "A dip of 1,000 ppm hides a thousand of those parts, or 0.1% of the brightness. On the chart, this dip appears at −1,000 ppm.",
  ],
  corrected: [
    "Original and corrected flux",
    "The original flux here has already gone through the mission's processing and was put on a relative scale. In the corrected version, Asteria also reduces slow variations to highlight short dips.",
    "A star can slowly brighten over several days. Removing that trend helps reveal a transit of a few hours. In short segments, the correction can also weaken the signal.",
  ],
  aperture: [
    "Aperture flux",
    "The telescope measures light in small squares of the image, called pixels. The aperture is the set of squares chosen to measure a star.",
    "Adding up the light of these pixels lets us follow the brightness. Part of the light can also come from the sky background or from a neighboring star.",
  ],
  exposure: [
    "Exposure",
    "A measurement made while the detector gathers light during an interval. A valid exposure usually becomes one point on the chart.",
    "If there is a pointing problem, the measurement can be discarded. That is why the total of usable exposures can be smaller than the total recorded.",
  ],
  cadence: [
    "Cadence",
    "The typical interval between two consecutive measurements.",
    "With one measurement every two minutes, we can see about 30 points in an hour. With one every half hour, we see only two. A short passage becomes harder to detail.",
  ],
  time: [
    "Time and day zero",
    "In this curve, the first valid point is day zero. The following numbers count the Earth days that have passed since then.",
    "Day 2.5 means two days and twelve hours after the first measurement. The time control moves the marker without changing the observations.",
  ],
  bjd: [
    "BKJD and BTJD",
    "Two ways of counting days used by the telescopes. Both take into account the time light needs to reach the Solar System's center of mass.",
    "Kepler and TESS start counting on different dates. To compare the two scales in Julian days, add 2,454,833 to Kepler's BKJD or 2,457,000 to TESS's BTJD.",
  ],
  phase: [
    "Full orbit and zoomed transit",
    "The program places several orbits of the planet on top of each other. Measurements made in the same part of the orbit then appear together, even if they were made on different days.",
    "The center of the estimated passage is at hour zero. Negative values come before the center, positive ones after it. The yellow band marks the estimated duration of the passage.",
  ],
  epoch: [
    "Transit epoch",
    "The instant chosen as the reference for the center of a passage. Together with the period, it helps predict when the next ones should happen.",
    "If a passage is centered on day 2 and the orbit lasts 5 days, the next centers should fall near days 7, 12 and 17.",
  ],
  bls: [
    "Transit search · BLS",
    "The algorithm tests many combinations of intervals and durations. For each one, it compares the brightness inside and outside the possible passages.",
    "If the brightness drops for two hours every three days, a three-day repetition can stand out. In a blind search, the program receives only the measurements, without knowing the expected period.",
  ],
  peak: [
    "Main peak",
    "The repetition that stood out most in the search. The peak measures the strength of the repetition hypothesis. In the light curve, what we look for are dips in brightness.",
    "A 4-day peak means the program found a pattern that seems to repeat every 4 days. There can be explanations other than a planet.",
  ],
  event: [
    "Observed event",
    "A possible passage or another change in brightness that the program can locate in the measurements.",
    "A single passage can cover several points on the chart. If the passage happened during a gap in the measurements, the detector may not be able to count it.",
  ],
  snr: [
    "Signal-to-noise ratio · S/N",
    "Compares the strength of the detected dip with the uncertainty that comes with the measurement. It is like trying to hear one voice in a crowded room.",
    "The larger the number, the more the pattern stands out from the estimated noise. A stellar eclipse can also produce a high number.",
  ],
  harmonic: [
    "Harmonic",
    "Sometimes the detector finds an interval related to the true period, such as half or twice its value.",
    "If the planet passes every 3 days but the telescope misses every other passage, the program may suggest 6 days. The pattern is similar, but the orbit lasts 3 days.",
  ],
  coverage: [
    "Observation coverage",
    "Shows which parts of the time were observed with enough quality for the analysis.",
    "If a star was observed for 20 days and the planet takes 15 days to complete an orbit, there may be too few passages to confirm the repetition.",
  ],
  odd: [
    "Difference between odd and even events",
    "The detector separates the dips into two alternating groups and compares how much brightness was lost in each group.",
    "If dips 1, 3 and 5 are deeper than dips 2, 4 and 6, one possibility is that two stars are eclipsing each other in turn.",
  ],
  secondary: [
    "Possible secondary eclipse",
    "Besides the main dip, another one appears in a different part of the orbit, tested here near half an orbit later.",
    "This can happen when an illuminated body passes behind another and stops contributing light. It is a clue for investigating the system.",
  ],
  injection: [
    "Simulated injection",
    "Asteria calculates the dip in brightness of a virtual planet and adds it to a copy of the real observations. The original file stays intact.",
    "Since we know the period and size we chose, we can test whether the detector finds the signal hidden in real noise.",
  ],
  recovery: [
    "Recovered signal",
    "The system managed to find the event it was looking for, with a period and time close enough to the reference values.",
    "If there were 20 known planets and the system identified 8 of them, it recovered 8 of 20. Not finding the others does not mean they do not exist.",
  ],
  wrong: [
    "Wrong peak",
    "The system accepted a repetition, but it does not match the event expected in that star.",
    "If we look for a passage every 5 days and the system accepts another every 8, we record a wrong peak. That is different from detecting nothing.",
  ],
  stage: [
    "Full search and classification",
    "The full search starts from all the curves and evaluates the first peak. The classification considers only the events we could match to the reference among the five best peaks.",
    "In the second option, the cases the search missed are left out of the count. That is why the total changes and the performance can look better.",
  ],
  precision: [
    "Precision",
    "Among the signals the system accepted as planets, how many really correspond to planets in the test?",
    "If the system accepted ten signals and eight were right, the precision was 80%. This does not count how many planets it missed.",
  ],
  model: [
    "Artificial intelligence model",
    "A program that learns patterns from examples already studied. Then it tries to recognize similar patterns in new data.",
    "Here it compares features of the dips in brightness. The answer helps the investigation and is not a scientific confirmation.",
  ],
  split: [
    "Training, validation and test",
    "In training, the model learns from examples. In validation, we choose adjustments and the limit for accepting a signal. The test is a final exam with stars left out of the two earlier steps.",
    "Separating by star keeps the program from seeing almost the same curve in training and in the test. The test sample is the set reserved for this exam.",
  ],
  classes: [
    "Class and score",
    "A class is a category, such as planet or sign of an eclipse. The model gives a number to each option to show which one matches the signal best.",
    "In the four-class table, we use the one with the highest score. A result of 0.8 does not mean an 80% chance that a planet exists.",
  ],
  threshold: [
    "Threshold",
    "The minimum score, decided during validation, for the system to accept a signal.",
    "Raising the limit usually reduces false alarms, but it can also make us miss planets with weak signals.",
  ],
  trees: [
    "Decision trees",
    "Each tree is a sequence of questions about the signal. For example, does the dip last a long time? Do the dips alternate in depth?",
    "A forest gathers the answers of many trees. The combined result helps reduce the dependence on a single sequence of questions.",
  ],
  cnn: [
    "Convolutional network · CNN",
    "A model that examines small segments of the curve looking for shapes that repeat. It learns from examples instead of being given a fixed drawing of a transit.",
    "Here the network sees the whole orbit and a zoomed view of the passage. “Real CNN” uses only observed events in training.",
  ],
  hybrid: [
    "Hybrid CNN",
    "A network trained with real observations and with examples the lab added on purpose.",
    "Besides virtual planets, we include simulated glitches to teach the difference. The test on new stars shows whether these examples really helped.",
  ],
  control: [
    "Control star",
    "A star used as a reference to check how many signals appear even without a planet listed in the catalog consulted.",
    "Having no event recorded in the KOI catalog does not prove that the star is alone. The signals found still need to be investigated.",
  ],
  noise: [
    "Noise and impulses",
    "Noise is the variation that makes it hard to see the signal we are looking for. An impulse is a sudden change that lasts briefly and can confuse the detector.",
    "Imagine a single point far below its neighbors. The system compares the segment around it with examples of transits. The shape alone does not reveal what caused the change.",
  ],
  window: [
    "Light window",
    "A small segment of the curve, chosen to examine what happens before, during and after a change in brightness.",
    "Here each window contains 21 neighboring measurements. A star observed for several days can provide many windows, so the number is larger than the number of stars.",
  ],
  missions: [
    "Kepler and TESS",
    "NASA space telescopes that measured the brightness of stars to look for planets. Kepler followed the same field for a long time. TESS observes different regions of the sky, called sectors.",
    "A quarter is a block of Kepler observations. A sector is a TESS region and campaign. The two telescopes can measure brightness at different rates.",
  ],
  ids: [
    "KIC, TIC and KOI",
    "KIC and TIC identify stars in the Kepler and TESS catalogs. KOI identifies an event of interest observed by Kepler.",
    "A star can have several events. The numbers help locate the right star and check whether two analyses are about the same target.",
  ],
  dr25: [
    "KOI DR25",
    "An edition of the catalog of Kepler signals of interest. It gathers information about the dips in brightness and the classification published for each event.",
    "The 25 indicates the data version. Asteria uses this record to compare the repetition it found with the one other researchers measured.",
  ],
  fits: [
    "FITS and MAST",
    "FITS is a file format used in astronomy. MAST is the scientific archive where these observations are kept.",
    "The link downloads the original measurements, with times, brightness and quality flags. Asteria's analysis file uses another format, called JSON.",
  ],
  velocity: [
    "Radial velocity",
    "The planet's gravity also moves the star. Astronomers observe small changes in the light that show when the star moves toward us or away from us.",
    "A repeating wobble can reveal the presence of a planet even when it does not pass in front of the star.",
  ],
  imaging: [
    "Direct imaging",
    "Astronomers try to separate the planet's light from the much more intense light of its star.",
    "It is like trying to see a faint dot next to a lighthouse. Special instruments help hide the star's glare.",
  ],
  lens: [
    "Gravitational microlensing",
    "The gravity of a star passing in front of another can magnify the light of the more distant star.",
    "A planet around the star in front can cause a small extra change in that magnification.",
  ],
  timing: [
    "Timing variations",
    "Some signals work like clocks, such as stellar pulses, eclipses or repeated transits. A planet can make these signals arrive a little earlier or later than expected.",
    "Comparing the predicted times with the observed ones can reveal a planet without seeing it directly.",
  ],
  astrometry: [
    "Astrometry",
    "The precise measurement of a star's position on the sky. A planet's gravity can shift the star very slightly from side to side.",
    "The shape of this wobble over time can reveal the orbit of a companion.",
  ],
  disk: [
    "Disk kinematics",
    "Young stars can have a disk of gas around them. Astronomers measure how that gas moves.",
    "A localized change in the speed of the gas can point to the gravitational pull of a forming planet.",
  ],
  modulation: [
    "Orbital brightness modulation",
    "The total brightness of a system can change along the orbit even without a passage in front of the star.",
    "In some positions we see more of the planet's lit side, like the phases of the Moon. This repeating pattern helps us study the orbit.",
  ],
};
