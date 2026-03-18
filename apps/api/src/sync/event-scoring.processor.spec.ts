import { Test, TestingModule } from '@nestjs/testing';
import { EventScoringProcessor } from './event-scoring.processor';
import { EventMatcherService } from '../integrations/event-matcher/event-matcher.service';
import { Job } from 'bullmq';

const makeJob = (eventId: string): Job<{ eventId: string }> =>
  ({ id: `test-score-${eventId}`, name: 'score-event', data: { eventId } } as Job<{ eventId: string }>);

describe('EventScoringProcessor', () => {
  let processor: EventScoringProcessor;
  let scoreOneEvent: jest.Mock;

  beforeEach(async () => {
    scoreOneEvent = jest.fn();
    const module: TestingModule = await Test.createTestingModule({
      providers: [
        EventScoringProcessor,
        {
          provide: EventMatcherService,
          useValue: { scoreOneEvent },
        },
      ],
    }).compile();

    processor = module.get(EventScoringProcessor);
  });

  it('delegates to eventMatcherService.scoreOneEvent with the job eventId', async () => {
    scoreOneEvent.mockResolvedValue({ pairs: 42, matches: 3 });

    const result = await processor.process(makeJob('evt-abc'));

    expect(scoreOneEvent).toHaveBeenCalledWith('evt-abc');
    expect(result).toEqual({ pairs: 42, matches: 3 });
  });

  it('propagates errors from scoreOneEvent so BullMQ can retry', async () => {
    scoreOneEvent.mockRejectedValue(new Error('DB connection lost'));

    await expect(processor.process(makeJob('evt-xyz'))).rejects.toThrow('DB connection lost');
  });

  it('returns zero counts when event is not found', async () => {
    scoreOneEvent.mockResolvedValue({ pairs: 0, matches: 0 });

    const result = await processor.process(makeJob('evt-missing'));

    expect(result).toEqual({ pairs: 0, matches: 0 });
  });
});
