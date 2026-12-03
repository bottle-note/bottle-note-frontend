import { render } from '@testing-library/react';
import JsonLd from './JsonLd';

describe('JsonLd', () => {
  it('리뷰 본문의 </script>가 script 태그 안에 원문으로 남지 않고 JSON으로 되읽힌다', () => {
    const content = '</script><script>alert(1)</script>';

    const { container } = render(
      <JsonLd data={{ '@type': 'Review', reviewBody: content }} />,
    );

    const scripts = container.querySelectorAll('script');
    expect(scripts).toHaveLength(1);
    const inner = scripts[0].innerHTML;
    expect(inner).not.toContain('</script');
    expect(JSON.parse(inner).reviewBody).toBe(content);
  });
});
